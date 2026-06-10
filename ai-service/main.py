"""
EasyDoc AI Microservice  —  FastAPI + scikit-learn  v2.0
Operational healthcare scheduling intelligence layer.

Endpoints:
  POST /predict/priority          — RandomForest priority score + level
  POST /predict/wait-time         — RandomForest wait-time (operational metrics)
  POST /recommend/specialist      — TF-IDF cosine similarity
  POST /predict/queue-congestion  — RandomForest congestion level + delay
  GET  /health                    — liveness check
"""

from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pandas as pd
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

log = logging.getLogger("easydoc-ai")
logging.basicConfig(level=logging.INFO, format="%(levelname)s  %(name)s  %(message)s")

DATA_DIR = Path(__file__).parent / "data"
URGENCY_MAP = {"EMERGENCY": 2, "NORMAL": 1, "ROUTINE": 0}

# ── Synthetic dataset generators (run once if CSVs are absent) ─────────────────

_rng = np.random.default_rng(42)


def _gen_priority(n: int = 800) -> pd.DataFrame:
    """
    Features: age, urgency_code, severity (1-10), symptom_count, emergency_flag, queue_pressure (0-1)
    Target:   priority_score (5-100), priority_level (LOW/MEDIUM/HIGH/CRITICAL)

    Formula intentionally mirrors clinical triage logic:
      EMERGENCY base=56, NORMAL base=28, ROUTINE base=0
      severity adds up to 50 pts, emergency_flag adds 18, age>60 adds 6
    """
    urgency = _rng.choice([0, 1, 2], p=[0.50, 0.35, 0.15], size=n)
    age = _rng.integers(5, 90, size=n)
    severity = _rng.integers(1, 10, size=n)
    symptom_count = _rng.integers(1, 8, size=n)
    emergency_flag = ((urgency == 2) | (_rng.random(n) < 0.05)).astype(int)
    queue_pressure = _rng.uniform(0.0, 1.0, size=n).round(2)

    score = np.clip(
        (
            urgency * 28
            + severity * 5
            + emergency_flag * 18
            + np.where(age > 60, 6, np.where(age < 10, 4, 0))
            + symptom_count * 1.5
            - queue_pressure * 3
            + _rng.normal(0, 4, n)
        ).round().astype(int),
        5, 100,
    )
    level = np.where(score >= 81, "CRITICAL",
             np.where(score >= 61, "HIGH",
             np.where(score >= 31, "MEDIUM", "LOW")))
    return pd.DataFrame({
        "age": age.astype(int),
        "urgency_code": urgency.astype(int),
        "severity": severity.astype(int),
        "symptom_count": symptom_count.astype(int),
        "emergency_flag": emergency_flag.astype(int),
        "queue_pressure": queue_pressure,
        "priority_score": score,
        "priority_level": level,
    })


def _gen_wait_time(n: int = 700) -> pd.DataFrame:
    """
    Features: urgency_code, queue_length, doctor_load (0-1),
              avg_consultation_duration (min), active_consultations
    Target:   wait_minutes

    Realism rules:
      - EMERGENCY base=8 min, NORMAL=25, ROUTINE=50
      - Each queued patient adds ~40% of avg_duration to wait
      - Higher doctor_load → longer wait
      - More active consultations → longer wait
      - Urgency reduces base wait (emergency queue jumpers)
    """
    urgency = _rng.choice([0, 1, 2], p=[0.50, 0.35, 0.15], size=n)
    queue_len = _rng.integers(0, 20, size=n)
    doctor_load = _rng.uniform(0.1, 1.0, size=n).round(2)
    avg_duration = _rng.integers(8, 30, size=n)
    active = _rng.integers(0, 5, size=n)

    base = np.where(urgency == 2, 8, np.where(urgency == 1, 25, 50))
    wait = np.clip(
        (
            base
            + queue_len * avg_duration * 0.40
            + doctor_load * 15
            + active * avg_duration * 0.30
            - urgency * 12
            + _rng.normal(0, 5, n)
        ).round().astype(int),
        1, 180,
    )
    return pd.DataFrame({
        "urgency_code": urgency.astype(int),
        "queue_length": queue_len.astype(int),
        "doctor_load": doctor_load,
        "avg_consultation_duration": avg_duration.astype(int),
        "active_consultations": active.astype(int),
        "wait_minutes": wait,
    })


def _gen_congestion(n: int = 600) -> pd.DataFrame:
    """
    Features: queue_length, doctor_availability (0-1), emergency_load, active_consultations
    Targets:  congestion_score (0-100), congestion_level (LOW/MEDIUM/HIGH), predicted_delay (min)
    """
    queue_len = _rng.integers(0, 25, size=n)
    doc_avail = _rng.uniform(0.0, 1.0, size=n).round(2)
    emerg_load = _rng.integers(0, 10, size=n)
    active = _rng.integers(0, 6, size=n)

    score = np.clip(
        (
            queue_len * 3.2
            + (1.0 - doc_avail) * 38
            + emerg_load * 4.5
            + active * 5.5
            + _rng.normal(0, 5, n)
        ).round().astype(int),
        0, 100,
    )
    level = np.where(score >= 65, "HIGH", np.where(score >= 35, "MEDIUM", "LOW"))
    delay = np.clip((score * 0.42 + _rng.normal(0, 3, n)).round().astype(int), 0, 60)
    return pd.DataFrame({
        "queue_length": queue_len.astype(int),
        "doctor_availability": doc_avail,
        "emergency_load": emerg_load.astype(int),
        "active_consultations": active.astype(int),
        "congestion_score": score,
        "congestion_level": level,
        "predicted_delay": delay,
    })


def _ensure(filename: str, gen_fn):
    path = DATA_DIR / filename
    if not path.exists():
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        df = gen_fn()
        df.to_csv(path, index=False)
        log.info("Generated %s  (%d rows)", filename, len(df))
        return df
    df = pd.read_csv(path)
    log.info("Loaded    %s  (%d rows)", filename, len(df))
    return df


# ── Train models at startup ────────────────────────────────────────────────────

log.info("Initialising datasets and models…")

# Priority ─────────────────────────────────────────────────────────────────────
_prio_df = _ensure("priority_dataset.csv", _gen_priority)
_PRIO_FEAT = ["age", "urgency_code", "severity", "symptom_count",
              "emergency_flag", "queue_pressure"]
_pX = _prio_df[_PRIO_FEAT].values

prio_score_model = RandomForestRegressor(n_estimators=120, random_state=42)
prio_score_model.fit(_pX, _prio_df["priority_score"].values)

prio_level_model = RandomForestClassifier(n_estimators=120, random_state=42)
prio_level_model.fit(_pX, _prio_df["priority_level"].values)
log.info("Priority models trained.")

# Wait-time ────────────────────────────────────────────────────────────────────
_wait_df = _ensure("wait_time_dataset.csv", _gen_wait_time)
_WAIT_FEAT = ["urgency_code", "queue_length", "doctor_load",
              "avg_consultation_duration", "active_consultations"]

wait_model = RandomForestRegressor(n_estimators=120, random_state=42)
wait_model.fit(_wait_df[_WAIT_FEAT].values, _wait_df["wait_minutes"].values)
log.info("Wait-time model trained.")

# Queue congestion ─────────────────────────────────────────────────────────────
_cong_df = _ensure("congestion_dataset.csv", _gen_congestion)
_CONG_FEAT = ["queue_length", "doctor_availability", "emergency_load",
              "active_consultations"]

cong_level_model = RandomForestClassifier(n_estimators=120, random_state=42)
cong_level_model.fit(_cong_df[_CONG_FEAT].values, _cong_df["congestion_level"].values)

cong_delay_model = RandomForestRegressor(n_estimators=120, random_state=42)
cong_delay_model.fit(_cong_df[_CONG_FEAT].values, _cong_df["predicted_delay"].values)
log.info("Congestion models trained.")

# TF-IDF specialist recommender ────────────────────────────────────────────────
SPECIALIST_CORPUS: dict[str, str] = {
    "Cardiologist": (
        "chest pain heart palpitations cardiac arrhythmia blood pressure hypertension "
        "shortness breath angina coronary cardiovascular irregular heartbeat chest tightness "
        "heart attack cholesterol racing pulse fainting syncope"
    ),
    "Dermatologist": (
        "skin rash acne eczema psoriasis allergy itching hives dermatitis fungal infection "
        "moles pigmentation discoloration dry skin blisters lesions warts burning skin"
    ),
    "Neurologist": (
        "headache migraine dizziness seizure numbness tingling nerve pain memory loss "
        "tremor epilepsy stroke balance coordination confusion cognitive brain"
    ),
    "Orthopedist": (
        "bone joint knee back pain fracture spine arthritis muscle pain sports injury "
        "shoulder hip ankle wrist inflammation swelling stiffness limited mobility"
    ),
    "Gastroenterologist": (
        "stomach abdomen digestion nausea vomiting bowel liver gallbladder acid reflux "
        "ulcer constipation diarrhea bloating cramps indigestion gas belching"
    ),
    "Pulmonologist": (
        "breathing cough asthma lung shortness breath pneumonia bronchitis wheezing "
        "respiratory infection throat oxygen chest tightness inhaler"
    ),
    "Psychiatrist": (
        "anxiety depression mental stress sleep disorder mood panic disorder bipolar "
        "phobia emotional psychosis insomnia burnout hallucination trauma"
    ),
    "Endocrinologist": (
        "diabetes thyroid hormones weight gain fatigue insulin blood sugar metabolic "
        "obesity adrenal gland polycystic hormone imbalance"
    ),
    "Ophthalmologist": (
        "eye vision blurred sight glaucoma cataract retina dry eyes infection "
        "discharge floaters light sensitivity eye pain redness"
    ),
    "General Physician": (
        "fever cold flu general checkup fatigue weakness routine examination "
        "vaccination mild symptoms body pain headache common cold"
    ),
}

_specialist_names = list(SPECIALIST_CORPUS.keys())
_tfidf = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", min_df=1)
_corpus_matrix = _tfidf.fit_transform(list(SPECIALIST_CORPUS.values()))
_vocab_set = set(_tfidf.get_feature_names_out())
log.info("TF-IDF specialist vectorizer ready  (%d terms).", len(_tfidf.vocabulary_))

# ── FastAPI app ────────────────────────────────────────────────────────────────

app = FastAPI(title="EasyDoc AI Service", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

from prometheus_fastapi_instrumentator import Instrumentator
Instrumentator().instrument(app).expose(app)  # exposes GET /metrics


# ── Pydantic schemas ───────────────────────────────────────────────────────────

class PriorityRequest(BaseModel):
    urgency: str                                                # EMERGENCY | NORMAL | ROUTINE
    severity: int        = Field(default=5, ge=1, le=10)       # symptom severity 1-10
    age: int             = Field(default=35, ge=1, le=120)
    emergency_flag: bool = False
    symptom_count: int   = Field(default=2, ge=1, le=15)
    queue_pressure: float = Field(default=0.5, ge=0.0, le=1.0) # current queue fullness 0-1


class PriorityResponse(BaseModel):
    priority_score: int
    priority_level: str   # LOW | MEDIUM | HIGH | CRITICAL
    confidence: float
    urgency: str


class WaitTimeRequest(BaseModel):
    urgency: str
    queue_length: int            = Field(default=5,  ge=0)
    doctor_load: float           = Field(default=0.5, ge=0.0, le=1.0)
    avg_consultation_duration: int = Field(default=20, ge=1)
    active_consultations: int    = Field(default=1,  ge=0)


class WaitTimeResponse(BaseModel):
    estimated_wait_minutes: int
    urgency: str


class SpecialistRequest(BaseModel):
    symptoms: str


class SpecialistResponse(BaseModel):
    recommended_specialist: str
    confidence: float
    matched_context: list[str]


class CongestionRequest(BaseModel):
    queue_length: int            = Field(default=5,  ge=0)
    doctor_availability: float   = Field(default=0.7, ge=0.0, le=1.0)
    emergency_load: int          = Field(default=0,  ge=0)
    active_consultations: int    = Field(default=1,  ge=0)


class CongestionResponse(BaseModel):
    congestion_level: str   # LOW | MEDIUM | HIGH
    predicted_delay: int    # additional delay minutes
    confidence: float


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "service": "EasyDoc AI", "version": "2.0.0"}


@app.post("/predict/priority", response_model=PriorityResponse)
def predict_priority(req: PriorityRequest):
    urgency_code = URGENCY_MAP.get(req.urgency.upper(), 1)
    features = np.array([[
        req.age,
        urgency_code,
        req.severity,
        req.symptom_count,
        int(req.emergency_flag or urgency_code == 2),
        req.queue_pressure,
    ]])

    score = int(round(float(prio_score_model.predict(features)[0])))
    score = max(5, min(100, score))

    level = prio_level_model.predict(features)[0]
    probas = prio_level_model.predict_proba(features)[0]
    confidence = round(float(max(probas)), 2)

    return PriorityResponse(
        priority_score=score,
        priority_level=level,
        confidence=confidence,
        urgency=req.urgency,
    )


@app.post("/predict/wait-time", response_model=WaitTimeResponse)
def predict_wait_time(req: WaitTimeRequest):
    urgency_code = URGENCY_MAP.get(req.urgency.upper(), 1)
    features = np.array([[
        urgency_code,
        req.queue_length,
        req.doctor_load,
        req.avg_consultation_duration,
        req.active_consultations,
    ]])
    minutes = max(1, int(round(float(wait_model.predict(features)[0]))))
    return WaitTimeResponse(estimated_wait_minutes=minutes, urgency=req.urgency)


@app.post("/recommend/specialist", response_model=SpecialistResponse)
def recommend_specialist(req: SpecialistRequest):
    text = req.symptoms.strip()
    if not text:
        return SpecialistResponse(
            recommended_specialist="General Physician",
            confidence=0.50,
            matched_context=[],
        )

    query_vec = _tfidf.transform([text.lower()])
    sims = cosine_similarity(query_vec, _corpus_matrix).flatten()
    best_idx = int(np.argmax(sims))
    best_score = float(sims[best_idx])

    if best_score < 0.05:
        return SpecialistResponse(
            recommended_specialist="General Physician",
            confidence=0.50,
            matched_context=[],
        )

    specialist = _specialist_names[best_idx]

    # Surface n-grams that appear in both the query and the winning corpus entry
    query_tokens = set(text.lower().split())
    context = [
        term for term in _vocab_set
        if all(w in query_tokens for w in term.split())
        and term in SPECIALIST_CORPUS[specialist]
    ][:6]

    return SpecialistResponse(
        recommended_specialist=specialist,
        confidence=round(min(best_score * 1.8, 0.99), 2),
        matched_context=context,
    )


@app.post("/predict/queue-congestion", response_model=CongestionResponse)
def predict_queue_congestion(req: CongestionRequest):
    features = np.array([[
        req.queue_length,
        req.doctor_availability,
        req.emergency_load,
        req.active_consultations,
    ]])

    level = cong_level_model.predict(features)[0]
    probas = cong_level_model.predict_proba(features)[0]
    confidence = round(float(max(probas)), 2)
    delay = max(0, int(round(float(cong_delay_model.predict(features)[0]))))

    return CongestionResponse(
        congestion_level=level,
        predicted_delay=delay,
        confidence=confidence,
    )


# ── Symptom severity keyword banks ────────────────────────────────────────────

_CRITICAL_PATTERNS = [
    "chest pain", "heart attack", "cardiac arrest", "stroke", "can't breathe",
    "cannot breathe", "not breathing", "unconscious", "unresponsive",
    "severe bleeding", "anaphylaxis", "coughing blood", "vomiting blood",
    "no pulse", "crushing chest", "sudden paralysis", "sudden vision loss",
    "worst headache of my life", "severe chest",
]
_HIGH_PATTERNS = [
    "difficulty breathing", "shortness of breath", "high fever", "severe pain",
    "intense headache", "sudden headache", "slurred speech", "rapid heartbeat",
    "chest tightness", "allergic reaction", "persistent vomiting", "breathlessness",
    "palpitations", "severe dizziness", "loss of consciousness", "fainting",
    "very high fever", "disoriented", "confusion",
]
_MEDIUM_PATTERNS = [
    "fever", "moderate pain", "persistent cough", "nausea", "dizziness",
    "vomiting", "swelling", "infection", "rash", "abdominal pain", "back pain",
    "joint pain", "sore throat", "earache", "migraine", "burning sensation",
    "muscle pain", "fatigue", "weakness", "headache",
]

_SEVERITY_REASONS = {
    "CRITICAL": "Critical symptom pattern detected: '{}'. This may indicate a life-threatening emergency requiring immediate care.",
    "HIGH":     "High severity symptom detected: '{}'. Prompt medical evaluation is strongly recommended.",
    "MEDIUM":   "Moderate symptoms identified: '{}'. Medical consultation is recommended within 24-48 hours.",
    "LOW":      "Mild symptoms described. Routine check-up or preventive consultation may be helpful.",
}
_SEVERITY_ACTIONS = {
    "CRITICAL": "Seek immediate emergency care now. Call emergency services or go to the nearest emergency room.",
    "HIGH":     "Book an urgent appointment as soon as possible. Do not delay seeking care.",
    "MEDIUM":   "Schedule an appointment with a specialist within the next 1-2 days.",
    "LOW":      "Book a routine appointment at your earliest convenience.",
}


def _first_match(text: str, patterns: list[str]) -> str | None:
    for p in patterns:
        if p in text:
            return p
    return None


class TriageRequest(BaseModel):
    symptoms: str
    age: int = Field(default=35, ge=1, le=120)


class TriageClassifyResponse(BaseModel):
    severity: str          # LOW | MEDIUM | HIGH | CRITICAL
    reason: str
    recommended_action: str
    recommended_specialist: str
    priority_score: int
    confidence: float


@app.post("/triage/classify", response_model=TriageClassifyResponse)
def triage_classify(req: TriageRequest):
    text = req.symptoms.lower()

    critical_match = _first_match(text, _CRITICAL_PATTERNS)
    high_match     = _first_match(text, _HIGH_PATTERNS)
    medium_match   = _first_match(text, _MEDIUM_PATTERNS)

    if critical_match:
        severity, urgency_code, eflag, sval, match = "CRITICAL", 2, 1, 9, critical_match
    elif high_match:
        severity, urgency_code, eflag, sval, match = "HIGH", 2, 0, 7, high_match
    elif medium_match:
        severity, urgency_code, eflag, sval, match = "MEDIUM", 1, 0, 4, medium_match
    else:
        severity, urgency_code, eflag, sval, match = "LOW", 0, 0, 2, ""

    reason = (
        _SEVERITY_REASONS[severity].format(match)
        if match else _SEVERITY_REASONS[severity]
    )

    # Specialist recommendation
    spec = recommend_specialist(SpecialistRequest(symptoms=req.symptoms))

    # Priority model score
    symptom_count = max(1, len([s for s in req.symptoms.split(",") if s.strip()]))
    features = np.array([[req.age, urgency_code, sval, symptom_count, eflag, 0.5]])
    score = int(round(float(prio_score_model.predict(features)[0])))
    score = max(5, min(100, score))
    probas = prio_level_model.predict_proba(features)[0]
    confidence = round(float(max(probas)), 2)

    return TriageClassifyResponse(
        severity=severity,
        reason=reason,
        recommended_action=_SEVERITY_ACTIONS[severity],
        recommended_specialist=spec.recommended_specialist,
        priority_score=score,
        confidence=confidence,
    )


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
