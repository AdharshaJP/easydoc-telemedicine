import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { predictPriority, recommendSpecialist, getAvailableDoctorsNow, bookEmergencyAppointment } from '../api/client'
import { useWebSocket } from '../hooks/useWebSocket'
import toast from 'react-hot-toast'
import {
  AlertTriangle, X, Brain, Stethoscope, ChevronRight,
  Clock, CheckCircle, Loader2, Zap, Heart
} from 'lucide-react'

// ─────────────────────────────────────────────────────────────────────────────
// Patient Emergency Flow
// ─────────────────────────────────────────────────────────────────────────────

const SYMPTOMS_QUICK = [
  'Chest pain', 'Difficulty breathing', 'Severe headache',
  'High fever', 'Unconsciousness', 'Severe bleeding', 'Allergic reaction',
]

const STEPS = ['Symptoms', 'AI Analysis', 'Choose Doctor']

function UrgencyBadge({ score }) {
  const critical = score >= 70
  const urgent   = score >= 40
  return (
    <motion.div
      animate={critical ? { scale: [1, 1.05, 1] } : {}}
      transition={{ duration: 1, repeat: Infinity }}
      className={`flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm ${
        critical ? 'bg-red-100 text-red-700 border-2 border-red-400' :
        urgent   ? 'bg-amber-100 text-amber-700 border-2 border-amber-400' :
                   'bg-emerald-100 text-emerald-700 border-2 border-emerald-400'
      }`}>
      <AlertTriangle className="w-4 h-4" />
      {critical ? 'CRITICAL — Immediate attention' : urgent ? 'URGENT' : 'Moderate'}
      <span className="ml-1 opacity-70">({score}/100)</span>
    </motion.div>
  )
}

// Fetches real doctors and lets patient pick one; then books the emergency appointment
function DoctorSearch({ aiResult, symptoms, onBooked }) {
  const [doctors,   setDoctors]   = useState([])
  const [loading,   setLoading]   = useState(true)
  const [booking,   setBooking]   = useState(false)
  const [bookedDoc, setBookedDoc] = useState(null)
  const bookingRef = useRef(false) // guard against double-click

  useEffect(() => {
    const fetch = async () => {
      setLoading(true)
      try {
        // Only show doctors who are currently available (not in a booked appointment)
        const res = await getAvailableDoctorsNow(aiResult?.specialist)
        setDoctors(res.data)
      } catch {
        setDoctors([])
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [aiResult?.specialist])

  const handleSelectDoctor = async (doc) => {
    if (bookingRef.current) return
    bookingRef.current = true
    setBooking(true)
    setBookedDoc(doc)
    try {
      const res = await bookEmergencyAppointment({
        doctorId:       doc.id,
        symptoms:       symptoms,
        urgencyScore:   aiResult?.score ?? 80,
        specialist:     aiResult?.specialist ?? doc.specialty,
        priorityLevel:  aiResult?.priority_level ?? 'HIGH',
      })
      onBooked(res.data, doc)
    } catch (err) {
      toast.error(err.response?.data?.error ?? 'Could not book emergency — please try again.')
      setBooking(false)
      setBookedDoc(null)
      bookingRef.current = false
    }
  }

  if (loading) {
    return (
      <div className="text-center space-y-4 py-6">
        <div className="relative w-24 h-24 mx-auto">
          <motion.div className="absolute inset-0 rounded-full border-4 border-red-400"
            animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }}
            transition={{ duration: 1.5, repeat: Infinity }} />
          <div className="absolute inset-0 rounded-full bg-red-50 flex items-center justify-center">
            <Stethoscope className="w-10 h-10 text-red-600" />
          </div>
        </div>
        <p className="text-gray-700 font-semibold">Finding available doctors…</p>
        {aiResult?.specialist && (
          <p className="text-gray-400 text-sm">Looking for {aiResult.specialist} specialists</p>
        )}
      </div>
    )
  }

  if (booking && bookedDoc) {
    return (
      <div className="text-center py-8 space-y-4">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
          <Loader2 className="w-12 h-12 text-red-500 mx-auto" />
        </motion.div>
        <p className="font-semibold text-gray-800">Request sent to</p>
        <p className="text-red-700 font-bold">Dr. {bookedDoc.user?.fullName ?? bookedDoc.fullName}</p>
        <p className="text-gray-400 text-sm">Waiting for doctor to accept…</p>
      </div>
    )
  }

  if (doctors.length === 0) {
    return (
      <div className="text-center py-8 space-y-2 text-gray-400">
        <Stethoscope className="w-10 h-10 mx-auto text-gray-200" />
        <p className="text-sm">No doctors available right now.</p>
      </div>
    )
  }

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
      <div className="flex items-center gap-2 text-emerald-700 font-semibold mb-4">
        <CheckCircle className="w-5 h-5" />
        {doctors.length} doctor{doctors.length !== 1 ? 's' : ''} available
      </div>
      {doctors.slice(0, 5).map((doc, i) => {
        const name = doc.user?.fullName ?? doc.fullName ?? 'Unknown'
        return (
          <motion.button key={doc.id}
            initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.08 }}
            onClick={() => handleSelectDoctor(doc)}
            className="w-full flex items-center gap-4 p-4 border-2 border-gray-100 hover:border-red-400 hover:bg-red-50 rounded-xl transition-all text-left group">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-red-500 to-rose-400 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-gray-900">Dr. {name}</div>
              <div className="text-sm text-gray-500">{doc.specialty}</div>
              <div className="mt-1">
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">
                  Available
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-red-500 transition-colors" />
          </motion.button>
        )
      })}
    </motion.div>
  )
}

// Waiting panel — shown after booking is sent, before doctor responds
function WaitingForDoctor({ appointment, doctor, onDeclined }) {
  return (
    <div className="text-center py-6 space-y-4">
      <motion.div
        animate={{ scale: [1, 1.08, 1] }}
        transition={{ duration: 1.2, repeat: Infinity }}
        className="w-20 h-20 rounded-full bg-red-50 border-4 border-red-300 flex items-center justify-center mx-auto">
        <Clock className="w-10 h-10 text-red-500" />
      </motion.div>
      <div>
        <p className="font-bold text-gray-800 text-lg">Waiting for doctor</p>
        <p className="text-gray-500 text-sm mt-1">
          Dr. {doctor?.user?.fullName ?? doctor?.fullName ?? 'the doctor'} has been notified.
        </p>
        <p className="text-xs text-gray-400 mt-2">You'll be connected as soon as they accept.</p>
      </div>
      <div className="flex items-center gap-1 justify-center">
        {[0,1,2].map(i => (
          <motion.div key={i} className="w-2 h-2 bg-red-500 rounded-full"
            animate={{ y: [-4, 4, -4] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
        ))}
      </div>
      <button onClick={onDeclined} className="text-xs text-gray-400 hover:text-gray-600 underline mt-2">
        Cancel and choose another doctor
      </button>
    </div>
  )
}

export function PatientEmergencyModal({ open, onClose }) {
  const navigate = useNavigate()
  const [step,          setStep]          = useState(0)
  const [symptoms,      setSymptoms]      = useState([])
  const [text,          setText]          = useState('')
  const [aiResult,      setAiResult]      = useState(null)
  const [analyzing,     setAnalyzing]     = useState(false)
  const [appointment,   setAppointment]   = useState(null) // { id, doctorId, … }
  const [chosenDoctor,  setChosenDoctor]  = useState(null)
  const [waitingDoc,    setWaitingDoc]    = useState(false)

  const combinedSymptoms = [...symptoms, text].filter(Boolean).join(', ')

  const reset = () => {
    setStep(0); setSymptoms([]); setText(''); setAiResult(null)
    setAppointment(null); setChosenDoctor(null); setWaitingDoc(false)
  }
  const handleClose = () => { reset(); onClose() }

  const toggleSym = (s) => setSymptoms(p => p.includes(s) ? p.filter(x => x !== s) : [...p, s])

  // Subscribe to appointment response once we have an appointmentId
  useWebSocket(
    appointment ? [`/topic/appointment/${appointment.id}`] : [],
    (msg) => {
      if (msg.action === 'accept') {
        const params = new URLSearchParams({
          doctor: chosenDoctor?.user?.fullName ?? chosenDoctor?.fullName ?? 'Doctor',
        })
        if (appointment?.meetingLink) params.set('room', appointment.meetingLink.split('/').pop())
        handleClose()
        navigate(`/consultation/${appointment.id}?${params.toString()}`)
      } else if (msg.action === 'decline') {
        setWaitingDoc(false)
        setAppointment(null)
        setChosenDoctor(null)
      }
    },
    !!appointment
  )

  const analyze = async () => {
    setStep(1)
    setAnalyzing(true)
    try {
      const combined      = combinedSymptoms || 'emergency chest pain'
      const symptomCount  = [...symptoms, ...text.split(/[,.\n]+/).filter(Boolean)].filter(Boolean).length
      const [specRes, prioRes] = await Promise.all([
        recommendSpecialist({ symptoms: combined }),
        predictPriority({
          urgency: 'EMERGENCY',
          severity: 5,
          age: 35,
          emergency_flag: 1,
          symptom_count: Math.max(1, symptomCount),
          queue_pressure: 0.7,
        }),
      ])
      setAiResult({
        specialist:     specRes.data.recommended_specialist,
        score:          prioRes.data.priority_score,
        confidence:     prioRes.data.confidence,
        priority_level: prioRes.data.priority_level,
      })
    } catch {
      setAiResult({ specialist: 'Emergency Medicine', score: 85, confidence: 0.92, priority_level: 'CRITICAL' })
    } finally {
      setAnalyzing(false)
      setTimeout(() => setStep(2), 800)
    }
  }

  // Called by DoctorSearch after bookEmergencyAppointment succeeds
  const handleBooked = (appt, doc) => {
    setAppointment(appt)
    setChosenDoctor(doc)
    setWaitingDoc(true)
  }

  if (!open) return null

  return (
    <AnimatePresence>
      <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
        <motion.div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

        <motion.div className="relative bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden z-10"
          initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}>
          {/* Red header */}
          <div className="bg-gradient-to-r from-red-600 to-rose-500 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 1, repeat: Infinity }}
                  className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-white" />
                </motion.div>
                <div>
                  <h2 className="text-white font-bold text-lg">Emergency Consultation</h2>
                  <p className="text-red-100 text-xs">Priority response — Step {step + 1} of 3</p>
                </div>
              </div>
              <button onClick={handleClose} className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex gap-1.5 mt-4">
              {STEPS.map((s, i) => (
                <div key={s} className={`flex-1 h-1 rounded-full transition-colors ${i <= step ? 'bg-white' : 'bg-white/30'}`} />
              ))}
            </div>
          </div>

          <div className="p-5 max-h-[65vh] overflow-y-auto">
            <AnimatePresence mode="wait">

              {/* Step 0: Symptoms */}
              {step === 0 && (
                <motion.div key="s0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                  className="space-y-4">
                  <p className="text-sm font-semibold text-gray-700">What are your symptoms?</p>
                  <div className="flex flex-wrap gap-2">
                    {SYMPTOMS_QUICK.map(s => (
                      <button key={s} onClick={() => toggleSym(s)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border-2 transition-all ${
                          symptoms.includes(s) ? 'bg-red-100 border-red-400 text-red-700' : 'border-gray-200 text-gray-600 hover:border-red-300'
                        }`}>
                        {s}
                      </button>
                    ))}
                  </div>
                  <textarea rows={3} value={text} onChange={e => setText(e.target.value)}
                    className="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-red-400 resize-none"
                    placeholder="Describe in detail (duration, severity, location…)" />
                </motion.div>
              )}

              {/* Step 1: AI Analysis */}
              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                  {analyzing ? (
                    <div className="text-center py-8 space-y-4">
                      <motion.div animate={{ rotate: 360 }} transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}>
                        <Brain className="w-12 h-12 text-red-500 mx-auto" />
                      </motion.div>
                      <p className="text-gray-700 font-semibold">AI analyzing symptoms…</p>
                    </div>
                  ) : aiResult && (
                    <div className="space-y-3">
                      <UrgencyBadge score={aiResult.score} />
                      {aiResult.priority_level && (
                        <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                          aiResult.priority_level === 'CRITICAL' ? 'bg-red-100 text-red-700 border-red-300' :
                          aiResult.priority_level === 'HIGH'     ? 'bg-orange-100 text-orange-700 border-orange-300' :
                          aiResult.priority_level === 'MEDIUM'   ? 'bg-amber-100 text-amber-700 border-amber-300' :
                                                                   'bg-emerald-100 text-emerald-700 border-emerald-300'
                        }`}>
                          Priority level: {aiResult.priority_level}
                        </div>
                      )}
                      <div className="p-4 bg-gray-50 rounded-xl space-y-2">
                        <div className="flex items-center gap-2">
                          <Stethoscope className="w-4 h-4 text-red-500" />
                          <span className="text-sm font-semibold text-gray-800">Recommended: {aiResult.specialist}</span>
                        </div>
                        <div className="text-xs text-gray-500">
                          AI confidence: {Math.round(aiResult.confidence * 100)}%
                        </div>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Step 2: Doctor search or waiting */}
              {step === 2 && (
                <motion.div key="s2" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  {waitingDoc ? (
                    <WaitingForDoctor
                      appointment={appointment}
                      doctor={chosenDoctor}
                      onDeclined={() => {
                        setWaitingDoc(false)
                        setAppointment(null)
                        setChosenDoctor(null)
                      }}
                    />
                  ) : (
                    <DoctorSearch
                      aiResult={aiResult}
                      symptoms={combinedSymptoms}
                      onBooked={handleBooked}
                    />
                  )}
                </motion.div>
              )}

            </AnimatePresence>
          </div>

          {/* Footer — step 0 only */}
          {step === 0 && (
            <div className="p-5 border-t border-gray-100">
              <button onClick={analyze}
                disabled={symptoms.length === 0 && !text.trim()}
                className="w-full flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 disabled:bg-red-200 text-white font-semibold py-3 rounded-xl transition-colors">
                <Zap className="w-4 h-4" />
                Get emergency help
              </button>
              <p className="text-center text-xs text-gray-400 mt-2">
                For life-threatening emergencies, call 911 immediately
              </p>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Doctor Emergency Notification Popup
// ─────────────────────────────────────────────────────────────────────────────

export function DoctorEmergencyPopup({ emergency, onAccept, onReject }) {
  const [countdown, setCountdown] = useState(30)

  useEffect(() => {
    if (!emergency) return
    setCountdown(30)
    const t = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { clearInterval(t); onReject(); return 0 }
        return c - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [emergency]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!emergency) return null

  const pct = (countdown / 30) * 100

  return (
    <AnimatePresence>
      <motion.div className="fixed bottom-6 right-6 z-50 w-80"
        initial={{ x: 100, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 100, opacity: 0 }}
        transition={{ type: 'spring', damping: 20 }}>
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden border-2 border-red-400">
          <div className="h-1 bg-gray-100">
            <motion.div className="h-full bg-red-500 rounded-full"
              initial={{ width: '100%' }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.5 }} />
          </div>

          <div className="p-4">
            <div className="flex items-start gap-3">
              <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 0.8, repeat: Infinity }}
                className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </motion.div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-red-700">EMERGENCY REQUEST</span>
                  <span className="text-xs text-gray-400 font-mono">{countdown}s</span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1">{emergency.patientName}</p>
                <p className="text-xs text-gray-500 mt-0.5">{emergency.symptoms}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  <span className="badge bg-red-100 text-red-700 border border-red-200 text-xs px-2 py-0.5 rounded-full">
                    Score: {emergency.urgencyScore}/10
                  </span>
                  <span className={`badge text-xs px-2 py-0.5 rounded-full border ${
                    emergency.priorityLevel === 'CRITICAL' ? 'bg-red-50 text-red-700 border-red-200' :
                    emergency.priorityLevel === 'HIGH'     ? 'bg-orange-50 text-orange-700 border-orange-200' :
                                                             'bg-amber-50 text-amber-700 border-amber-200'
                  }`}>
                    {emergency.priorityLevel}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-4">
              <button onClick={onAccept}
                className="flex-1 flex items-center justify-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold py-2.5 rounded-xl transition-colors">
                <CheckCircle className="w-4 h-4" />
                Accept
              </button>
              <button onClick={onReject}
                className="flex-1 flex items-center justify-center gap-1.5 border-2 border-gray-200 hover:border-red-300 hover:bg-red-50 text-gray-600 hover:text-red-600 text-sm font-semibold py-2.5 rounded-xl transition-colors">
                <X className="w-4 h-4" />
                Decline
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  )
}
