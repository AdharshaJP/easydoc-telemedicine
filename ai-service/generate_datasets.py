"""
Standalone synthetic dataset generator for EasyDoc AI Service.

Run once to pre-create the CSVs before starting the service:
    python generate_datasets.py

The service also calls this logic automatically at startup if any CSV is missing.

Datasets produced in ./data/:
  priority_dataset.csv   — 800 rows, priority score + level
  wait_time_dataset.csv  — 700 rows, estimated wait minutes
  congestion_dataset.csv — 600 rows, queue congestion level + delay
"""

import numpy as np
import pandas as pd
from pathlib import Path

DATA_DIR = Path(__file__).parent / "data"
_rng = np.random.default_rng(42)


def gen_priority(n: int = 800) -> pd.DataFrame:
    """
    Simulates clinical triage scoring.

    Features
    --------
    age              : patient age in years (5-89)
    urgency_code     : 0=ROUTINE, 1=NORMAL, 2=EMERGENCY
    severity         : self-reported symptom severity 1-10
    symptom_count    : number of distinct symptoms reported (1-7)
    emergency_flag   : 1 if patient flagged as emergency (includes urgency==2)
    queue_pressure   : current queue fullness 0.0-1.0

    Target
    ------
    priority_score   : triage score 5-100
    priority_level   : LOW(<31) / MEDIUM(31-60) / HIGH(61-80) / CRITICAL(>80)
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


def gen_wait_time(n: int = 700) -> pd.DataFrame:
    """
    Simulates realistic scheduling wait times driven by live queue state.

    Features
    --------
    urgency_code              : 0/1/2 as above
    queue_length              : appointments ahead in queue (0-19)
    doctor_load               : 0.0-1.0 fraction of capacity used
    avg_consultation_duration : average minutes per consultation (8-29)
    active_consultations      : consultations in progress right now (0-4)

    Target
    ------
    wait_minutes : expected wait 1-180 min

    Logic
    -----
    - EMERGENCY base 8 min, NORMAL 25, ROUTINE 50
    - Each queued patient adds ~40% of avg_duration minutes
    - Higher doctor_load and more active consultations increase wait
    - Higher urgency jumps the queue (reduces base by urgency * 12)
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


def gen_congestion(n: int = 600) -> pd.DataFrame:
    """
    Simulates healthcare queue congestion state.

    Features
    --------
    queue_length          : total patients in queue (0-24)
    doctor_availability   : fraction of doctors currently free (0.0-1.0)
    emergency_load        : number of emergency cases active (0-9)
    active_consultations  : consultations in progress (0-5)

    Targets
    -------
    congestion_score  : 0-100
    congestion_level  : LOW(<35) / MEDIUM(35-64) / HIGH(>=65)
    predicted_delay   : additional delay in minutes (0-60)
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


def generate_all(overwrite: bool = False) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    for filename, gen_fn in [
        ("priority_dataset.csv",   gen_priority),
        ("wait_time_dataset.csv",  gen_wait_time),
        ("congestion_dataset.csv", gen_congestion),
    ]:
        path = DATA_DIR / filename
        if path.exists() and not overwrite:
            df = pd.read_csv(path)
            print(f"  exists  {filename}  ({len(df)} rows)")
        else:
            df = gen_fn()
            df.to_csv(path, index=False)
            print(f"  created {filename}  ({len(df)} rows)")


if __name__ == "__main__":
    import sys
    overwrite = "--overwrite" in sys.argv
    print("EasyDoc AI — dataset generator")
    print(f"Output dir: {DATA_DIR.resolve()}")
    print()
    generate_all(overwrite=overwrite)
    print("\nDone. Pass --overwrite to regenerate existing files.")
