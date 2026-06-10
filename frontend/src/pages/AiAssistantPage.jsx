import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  getDoctors, getDoctorMetrics,
  predictPriority, predictWaitTime, predictQueueCongestion, recommendSpecialist,
  classifySymptoms, getUserProfile, getRecommendedDoctor,
} from '../api/client'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Brain, Send, AlertTriangle, Clock, CheckCircle, Stethoscope,
  Activity, Bot, Sparkles, Info, BarChart3, ChevronDown,
  PhoneCall, MapPin, UserCheck, ArrowRight,
} from 'lucide-react'
import toast from 'react-hot-toast'

const URGENCY_OPTS = [
  { value: 'EMERGENCY', label: 'Emergency', icon: AlertTriangle, active: 'bg-red-600 text-white border-red-600' },
  { value: 'NORMAL',    label: 'Normal',    icon: Clock,         active: 'bg-amber-500 text-white border-amber-500' },
  { value: 'ROUTINE',   label: 'Routine',   icon: CheckCircle,   active: 'bg-emerald-600 text-white border-emerald-600' },
]

const QUICK_SYMPTOMS = [
  'Chest pain and shortness of breath',
  'Persistent headache and dizziness',
  'Fever, cough, and sore throat',
  'Lower back pain for 2 weeks',
  'Skin rash and itching',
]

const PRIORITY_LEVEL_STYLES = {
  LOW:      { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300' },
  MEDIUM:   { bg: 'bg-amber-100',   text: 'text-amber-700',   border: 'border-amber-300' },
  HIGH:     { bg: 'bg-orange-100',  text: 'text-orange-700',  border: 'border-orange-300' },
  CRITICAL: { bg: 'bg-red-100',     text: 'text-red-700',     border: 'border-red-300' },
}

const CONGESTION_LEVEL_STYLES = {
  LOW:    { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: '🟢' },
  MEDIUM: { bg: 'bg-amber-50',   text: 'text-amber-700',   dot: '🟡' },
  HIGH:   { bg: 'bg-orange-50',  text: 'text-orange-700',  dot: '🟠' },
  SEVERE: { bg: 'bg-red-50',     text: 'text-red-700',     dot: '🔴' },
}

const SEVERITY_STYLES = {
  CRITICAL: { wrapperBg: 'bg-red-600',                              text: 'text-white',        badge: 'bg-red-700 text-red-100', icon: AlertTriangle, label: 'CRITICAL — Seek immediate emergency care' },
  HIGH:     { wrapperBg: 'bg-orange-100 border border-orange-300',  text: 'text-orange-800',   badge: 'bg-white/60',             icon: AlertTriangle, label: 'HIGH Severity — See a doctor today' },
  MEDIUM:   { wrapperBg: 'bg-amber-100 border border-amber-200',    text: 'text-amber-800',    badge: 'bg-white/60',             icon: Clock,         label: 'MEDIUM Severity — Schedule soon' },
  LOW:      { wrapperBg: 'bg-emerald-100 border border-emerald-200', text: 'text-emerald-800', badge: 'bg-white/60',             icon: CheckCircle,   label: 'LOW Severity — Routine care appropriate' },
}

const SEVERITY_MAP = { EMERGENCY: 5, NORMAL: 3, ROUTINE: 1 }

const FALLBACK_METRICS = {
  queueLength: 3, activeConsultations: 1,
  doctorLoad: 0.4, avgConsultationDuration: 20,
  emergencyCount: 0, doctorAvailability: 0.6,
}

function getEmergencyContacts(location = '') {
  const loc = (location || '').toLowerCase()
  if (
    loc.includes('india') || loc.includes('delhi') || loc.includes('mumbai') ||
    loc.includes('bangalore') || loc.includes('bengaluru') || loc.includes('chennai') ||
    loc.includes('kolkata') || loc.includes('hyderabad') || loc.includes('pune')
  ) {
    return [
      { service: 'Ambulance', number: '108' },
      { service: 'National Emergency', number: '112' },
      { service: 'Telemedicine Helpline', number: '1800-599-0019' },
    ]
  }
  if (
    loc.includes('uk') || loc.includes('united kingdom') || loc.includes('england') ||
    loc.includes('london') || loc.includes('scotland') || loc.includes('wales')
  ) {
    return [
      { service: 'Emergency Services', number: '999' },
      { service: 'NHS Non-Emergency', number: '111' },
    ]
  }
  if (
    loc.includes('australia') || loc.includes('sydney') || loc.includes('melbourne') ||
    loc.includes('brisbane') || loc.includes('perth') || loc.includes('adelaide')
  ) {
    return [
      { service: 'Emergency Services', number: '000' },
      { service: 'Healthdirect', number: '1800 022 222' },
      { service: 'Poison Information Centre', number: '13 11 26' },
    ]
  }
  if (
    loc.includes('canada') || loc.includes('toronto') || loc.includes('vancouver') ||
    loc.includes('montreal') || loc.includes('ottawa') || loc.includes('calgary')
  ) {
    return [
      { service: 'Emergency Services', number: '911' },
      { service: 'Health Link', number: '811' },
    ]
  }
  return [
    { service: 'Emergency Services', number: '911' },
    { service: 'Poison Control Center', number: '1-800-222-1222' },
    { service: 'Crisis Helpline', number: '988' },
  ]
}

function PriorityRing({ score }) {
  const pct = score / 100
  const r = 32, c = 2 * Math.PI * r
  return (
    <svg width="88" height="88" viewBox="0 0 88 88">
      <circle cx="44" cy="44" r={r} fill="none" stroke="#f1f5f9" strokeWidth="8" />
      <circle cx="44" cy="44" r={r} fill="none"
        stroke={score > 70 ? '#ef4444' : score > 40 ? '#f59e0b' : '#10b981'}
        strokeWidth="8" strokeLinecap="round"
        strokeDasharray={`${pct * c} ${c}`}
        strokeDashoffset={c / 4}
        style={{ transition: 'stroke-dasharray 0.8s ease' }} />
      <text x="44" y="44" textAnchor="middle" dominantBaseline="middle"
        fontSize="18" fontWeight="bold" fill="#111827">{score}</text>
    </svg>
  )
}

export default function AiAssistantPage() {
  const navigate = useNavigate()
  const [symptoms, setSymptoms]             = useState('')
  const [urgency, setUrgency]               = useState('NORMAL')
  const [result, setResult]                 = useState(null)
  const [loading, setLoading]               = useState(false)
  const [typingDone, setTypingDone]         = useState(false)
  const [doctors, setDoctors]               = useState([])
  const [doctorId, setDoctorId]             = useState('')
  const [userProfile, setUserProfile]       = useState(null)
  const [recommendation, setRecommendation] = useState(null)
  const [loadingRec, setLoadingRec]         = useState(false)

  useEffect(() => {
    getDoctors().then(r => {
      setDoctors(r.data)
      if (r.data.length > 0) setDoctorId(String(r.data[0].id))
    }).catch(() => {})
    getUserProfile().then(r => setUserProfile(r.data)).catch(() => {})
  }, [])

  const handleAnalyze = async () => {
    if (!symptoms.trim()) { toast.error('Describe your symptoms first.'); return }
    setLoading(true)
    setResult(null)
    setRecommendation(null)
    setTypingDone(false)
    try {
      let metrics = { ...FALLBACK_METRICS }
      if (doctorId) {
        try {
          const m = (await getDoctorMetrics(doctorId)).data
          metrics = {
            queueLength: m.queueLength,
            activeConsultations: m.activeConsultations,
            doctorLoad: m.doctorLoad,
            avgConsultationDuration: m.avgConsultationDuration,
            emergencyCount: m.emergencyCount,
            doctorAvailability: m.doctorAvailability ?? (1 - m.doctorLoad),
          }
        } catch {
          // proceed with fallback metrics
        }
      }

      const symptomCount = symptoms.trim().split(/[,.\n]+/).filter(Boolean).length

      const [specRes, prioRes, waitRes, congRes, triageRes] = await Promise.all([
        recommendSpecialist({ symptoms }),
        predictPriority({
          urgency,
          severity: SEVERITY_MAP[urgency] ?? 3,
          age: 35,
          emergency_flag: urgency === 'EMERGENCY' ? 1 : 0,
          symptom_count: symptomCount,
          queue_pressure: Math.min(1, metrics.queueLength / 10),
        }),
        predictWaitTime({
          urgency,
          queue_length: metrics.queueLength,
          doctor_load: metrics.doctorLoad,
          avg_consultation_duration: metrics.avgConsultationDuration,
          active_consultations: metrics.activeConsultations,
        }),
        predictQueueCongestion({
          queue_length: metrics.queueLength,
          doctor_availability: metrics.doctorAvailability,
          emergency_load: metrics.emergencyCount,
          active_consultations: metrics.activeConsultations,
        }),
        classifySymptoms({ symptoms, age: 35 }).catch(() => ({ data: null })),
      ])

      const triage = triageRes.data

      setResult({
        specialist:  specRes.data,
        priority:    prioRes.data,
        wait:        waitRes.data,
        congestion:  congRes.data,
        triage,
      })
      setTimeout(() => setTypingDone(true), 800)

      if (triage?.severity !== 'CRITICAL') {
        setLoadingRec(true)
        const spec = triage?.recommended_specialist ?? specRes.data?.recommended_specialist
        getRecommendedDoctor(spec)
          .then(r => { if (r.data) setRecommendation(r.data) })
          .catch(() => {})
          .finally(() => setLoadingRec(false))
      }
    } catch {
      toast.error('AI service unreachable. Is the FastAPI service running?')
    } finally {
      setLoading(false)
    }
  }

  const priorityLevelStyle = result?.priority?.priority_level
    ? (PRIORITY_LEVEL_STYLES[result.priority.priority_level] ?? PRIORITY_LEVEL_STYLES.MEDIUM)
    : null

  const congestionLevel = result?.congestion?.congestion_level ?? 'LOW'
  const congestionStyle = CONGESTION_LEVEL_STYLES[congestionLevel] ?? CONGESTION_LEVEL_STYLES.LOW

  const matchedContext = result?.specialist
    ? (result.specialist.matched_context ?? result.specialist.matched_keywords ?? [])
    : []

  const estimatedWait = result?.wait
    ? (result.wait.estimated_wait_minutes ?? result.wait.wait_minutes)
    : null

  const triageSeverity  = result?.triage?.severity
  const severityStyle   = triageSeverity ? (SEVERITY_STYLES[triageSeverity] ?? null) : null
  const SeverityIcon    = severityStyle?.icon ?? Info
  const isCritical      = triageSeverity === 'CRITICAL'
  const emergencyContacts = isCritical ? getEmergencyContacts(userProfile?.location) : []

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-start gap-4">
        <div className="w-12 h-12 bg-gradient-to-br from-violet-600 to-purple-500 rounded-2xl flex items-center justify-center flex-shrink-0">
          <Brain className="w-6 h-6 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">AI Health Assistant</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            FastAPI · RandomForest priority &amp; wait-time · TF-IDF specialist · Triage severity
          </p>
        </div>
      </motion.div>

      {/* Input card */}
      <div className="card p-5 space-y-4">
        {doctors.length > 0 && (
          <div>
            <label className="label flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-violet-500" />
              Doctor (live queue metrics)
            </label>
            <div className="relative">
              <select value={doctorId} onChange={e => setDoctorId(e.target.value)}
                className="input appearance-none pr-8 w-full">
                {doctors.map(d => (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialty}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
          </div>
        )}

        <div>
          <label className="label flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-violet-500" />
            Describe your symptoms
          </label>
          <textarea rows={4} value={symptoms}
            onChange={e => setSymptoms(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) handleAnalyze() }}
            className="input resize-none"
            placeholder="e.g. chest pain, shortness of breath, dizziness for the past 2 days…" />
          <p className="text-xs text-gray-400 mt-1">Press Ctrl+Enter to analyze</p>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-2">Quick fill:</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_SYMPTOMS.map(s => (
              <button key={s} type="button" onClick={() => setSymptoms(s)}
                className="text-xs px-2.5 py-1 bg-violet-50 text-violet-600 border border-violet-100 rounded-full hover:bg-violet-100 transition-colors">
                {s}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="label">Self-assessed urgency</label>
          <div className="flex gap-2">
            {URGENCY_OPTS.map(u => {
              const Icon = u.icon
              return (
                <button key={u.value} type="button" onClick={() => setUrgency(u.value)}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all ${
                    urgency === u.value ? u.active : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300'
                  }`}>
                  <Icon className="w-3.5 h-3.5" />
                  {u.label}
                </button>
              )
            })}
          </div>
        </div>

        <button onClick={handleAnalyze} disabled={loading}
          className="btn-primary w-full flex items-center justify-center gap-2"
          style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)' }}>
          {loading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
              Analyzing with AI…
            </span>
          ) : (
            <><Bot className="w-4 h-4" /> Analyze symptoms <Send className="w-3.5 h-3.5" /></>
          )}
        </button>
      </div>

      {/* Results */}
      <AnimatePresence>
        {result && (
          <motion.div key="results" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="space-y-4">
            {!typingDone && (
              <motion.div className="flex items-center gap-2 text-sm text-gray-400">
                <div className="flex gap-1">
                  {[0, 1, 2].map(i => (
                    <motion.div key={i} className="w-2 h-2 bg-violet-400 rounded-full"
                      animate={{ y: [-2, 2, -2] }} transition={{ repeat: Infinity, duration: 0.6, delay: i * 0.1 }} />
                  ))}
                </div>
                Processing results…
              </motion.div>
            )}

            {typingDone && (
              <>
                {/* Triage severity banner */}
                {severityStyle && (
                  <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
                    className={`rounded-2xl p-4 ${severityStyle.wrapperBg}`}>
                    <div className={`flex items-center gap-3 ${severityStyle.text}`}>
                      <SeverityIcon className="w-5 h-5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="font-bold text-sm">{severityStyle.label}</div>
                        {result.triage?.reason && (
                          <div className={`text-xs mt-0.5 ${isCritical ? 'text-red-100' : `${severityStyle.text} opacity-75`}`}>
                            {result.triage.reason}
                          </div>
                        )}
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${severityStyle.badge}`}>
                        {triageSeverity}
                      </span>
                    </div>
                    {result.triage?.recommended_action && (
                      <div className={`mt-2 text-xs pl-8 ${isCritical ? 'text-red-100' : `${severityStyle.text} opacity-75`}`}>
                        {result.triage.recommended_action}
                      </div>
                    )}
                  </motion.div>
                )}

                {/* CRITICAL: emergency contacts */}
                {isCritical && emergencyContacts.length > 0 && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                    className="card border-red-200 p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                        <PhoneCall className="w-4 h-4 text-red-600" />
                      </div>
                      <h2 className="font-semibold text-gray-800">Emergency Services</h2>
                      {userProfile?.location && (
                        <span className="ml-auto flex items-center gap-1 text-xs text-gray-400">
                          <MapPin className="w-3 h-3" />{userProfile.location}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {emergencyContacts.map(c => (
                        <div key={c.service}
                          className="flex items-center justify-between p-3 bg-red-50 rounded-xl">
                          <span className="text-sm text-gray-700">{c.service}</span>
                          <a href={`tel:${c.number.replace(/\s/g, '')}`}
                            className="flex items-center gap-1.5 text-sm font-bold text-red-600 hover:text-red-700">
                            <PhoneCall className="w-3.5 h-3.5" />{c.number}
                          </a>
                        </div>
                      ))}
                    </div>
                    {!userProfile?.location && (
                      <p className="mt-3 text-xs text-gray-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        Add your location in Settings for localised emergency numbers.
                      </p>
                    )}
                  </motion.div>
                )}

                {/* Specialist recommendation */}
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                  className="card border-violet-100 p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-violet-100 rounded-lg flex items-center justify-center">
                      <Stethoscope className="w-4 h-4 text-violet-600" />
                    </div>
                    <h2 className="font-semibold text-gray-800">Recommended specialist</h2>
                  </div>
                  <div className="text-3xl font-extrabold text-violet-700 mb-2">
                    {result.specialist.recommended_specialist}
                  </div>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-2 flex-1 bg-gray-100 rounded-full overflow-hidden">
                      <motion.div className="h-full bg-gradient-to-r from-violet-500 to-purple-400 rounded-full"
                        initial={{ width: 0 }}
                        animate={{ width: `${result.specialist.confidence * 100}%` }}
                        transition={{ duration: 0.8, ease: 'easeOut' }} />
                    </div>
                    <span className="text-xs font-semibold text-violet-600">
                      {Math.round(result.specialist.confidence * 100)}% match
                    </span>
                  </div>
                  {matchedContext.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {matchedContext.map(kw => (
                        <span key={kw} className="badge bg-violet-50 text-violet-600 border border-violet-100">
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </motion.div>

                {/* Priority + Wait */}
                <div className="grid grid-cols-2 gap-4">
                  <motion.div initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }}
                    className="card p-5 text-center">
                    <div className="text-xs font-medium text-gray-500 mb-3 flex items-center justify-center gap-1">
                      <Activity className="w-3.5 h-3.5" />
                      AI Priority Score
                    </div>
                    <div className="flex justify-center mb-2">
                      <PriorityRing score={result.priority.priority_score} />
                    </div>
                    {priorityLevelStyle && (
                      <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold border mb-2 ${priorityLevelStyle.bg} ${priorityLevelStyle.text} ${priorityLevelStyle.border}`}>
                        {result.priority.priority_level}
                      </span>
                    )}
                    <div className="text-xs text-gray-400">
                      {Math.round(result.priority.confidence * 100)}% confidence · RandomForest
                    </div>
                  </motion.div>

                  <motion.div initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 }}
                    className="card p-5 text-center">
                    <div className="text-xs font-medium text-gray-500 mb-3 flex items-center justify-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Predicted wait
                    </div>
                    <div className="text-5xl font-extrabold text-blue-600 mb-1">
                      {estimatedWait}
                    </div>
                    <div className="text-sm text-gray-500 mb-1">minutes</div>
                    <div className="text-xs text-gray-400">
                      {Math.round((result.wait.confidence ?? 0) * 100)}% confidence · RandomForest
                    </div>
                  </motion.div>
                </div>

                {/* Congestion */}
                {result.congestion && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                    className={`card p-5 ${congestionStyle.bg}`}>
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-8 h-8 bg-white/60 rounded-lg flex items-center justify-center">
                        <BarChart3 className={`w-4 h-4 ${congestionStyle.text}`} />
                      </div>
                      <h2 className={`font-semibold ${congestionStyle.text}`}>Queue Congestion</h2>
                      <span className={`ml-auto text-xs font-bold px-2.5 py-0.5 rounded-full bg-white/70 ${congestionStyle.text}`}>
                        {congestionStyle.dot} {congestionLevel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className={`${congestionStyle.text} opacity-80`}>Expected additional delay</span>
                      <span className={`font-bold text-lg ${congestionStyle.text}`}>
                        +{result.congestion.delay_minutes ?? 0} min
                      </span>
                    </div>
                    {result.congestion.confidence != null && (
                      <div className={`text-xs mt-2 ${congestionStyle.text} opacity-60`}>
                        {Math.round(result.congestion.confidence * 100)}% confidence · RandomForest
                      </div>
                    )}
                  </motion.div>
                )}

                {/* Doctor recommendation (non-critical) */}
                {!isCritical && (loadingRec || recommendation) && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
                    {loadingRec ? (
                      <div className="card p-5 flex items-center gap-3 text-sm text-gray-400">
                        <svg className="animate-spin h-4 w-4 text-violet-500" viewBox="0 0 24 24" fill="none">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                        </svg>
                        Finding best-available doctor…
                      </div>
                    ) : (
                      <div className="card border-blue-100 p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                            <UserCheck className="w-4 h-4 text-blue-600" />
                          </div>
                          <h2 className="font-semibold text-gray-800">Recommended doctor for you</h2>
                          <span className="ml-auto text-xs text-gray-500 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-full">
                            {recommendation.specialty}
                          </span>
                        </div>

                        <div className="text-xl font-bold text-gray-900 mb-4">{recommendation.doctorName}</div>

                        <div className="space-y-3 mb-4">
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500 w-24">Schedule load</span>
                            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                              <motion.div
                                className={`h-full rounded-full ${
                                  recommendation.doctorLoad > 0.7 ? 'bg-orange-400' :
                                  recommendation.doctorLoad > 0.4 ? 'bg-amber-400' : 'bg-emerald-400'
                                }`}
                                initial={{ width: 0 }}
                                animate={{ width: `${recommendation.doctorLoad * 100}%` }}
                                transition={{ duration: 0.7, ease: 'easeOut' }} />
                            </div>
                            <span className="text-xs font-semibold text-gray-600 w-8 text-right">
                              {Math.round(recommendation.doctorLoad * 100)}%
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            <div className="text-center p-2.5 bg-gray-50 rounded-xl">
                              <div className="text-lg font-bold text-gray-800">{recommendation.queueLength}</div>
                              <div className="text-xs text-gray-400">in queue</div>
                            </div>
                            <div className="text-center p-2.5 bg-gray-50 rounded-xl">
                              <div className="text-lg font-bold text-blue-600">{recommendation.estimatedWaitMinutes}</div>
                              <div className="text-xs text-gray-400">min wait</div>
                            </div>
                            <div className="text-center p-2.5 bg-gray-50 rounded-xl">
                              {recommendation.nextAvailableSlot ? (
                                <>
                                  <div className="text-sm font-bold text-emerald-600">
                                    {new Date(recommendation.nextAvailableSlot).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </div>
                                  <div className="text-xs text-gray-400">next slot</div>
                                </>
                              ) : (
                                <>
                                  <div className="text-sm font-bold text-gray-400">—</div>
                                  <div className="text-xs text-gray-400">no slot</div>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => navigate(`/book?doctorId=${recommendation.doctorId}`)}
                          className="btn-primary w-full flex items-center justify-center gap-2">
                          Book with {recommendation.doctorName.split(' ')[0]}
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* Disclaimer */}
                <div className="flex gap-2 p-4 bg-amber-50 border border-amber-100 rounded-xl">
                  <Info className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700">
                    This is an AI-assisted suggestion only and does not replace professional medical advice.
                    Always consult a qualified healthcare provider for diagnosis and treatment.
                  </p>
                </div>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
