import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { getMyAppointments, getDoctorAppointments } from '../api/client'
import { Avatar } from './Layout'
import {
  X, Star, Clock, Calendar, AlertTriangle, CheckCircle,
  ChevronRight, ChevronDown, Heart, Pill, Phone, FileText,
  Stethoscope, Activity, Wifi, WifiOff, LogOut, Settings,
  Brain, Shield, TrendingUp, Users, Edit3
} from 'lucide-react'

// ── Helpers ──────────────────────────────────────────────────────────────────

function StatusDot({ status }) {
  const map = {
    online:  { color: 'bg-emerald-500', label: 'Online' },
    away:    { color: 'bg-amber-400',   label: 'Away' },
    offline: { color: 'bg-gray-400',    label: 'Offline' },
  }
  const s = map[status] ?? map.offline
  return (
    <div className="flex items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${s.color} ${status === 'online' ? 'animate-pulse' : ''}`} />
      <span className="text-xs text-gray-500">{s.label}</span>
    </div>
  )
}

function CompletionRing({ pct, size = 64 }) {
  const r = (size - 8) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#f1f5f9" strokeWidth="6" />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="url(#grad)" strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (pct / 100) * c }}
          transition={{ duration: 1, ease: 'easeOut' }} />
        <defs>
          <linearGradient id="grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-gray-700">{pct}%</span>
    </div>
  )
}

function Section({ title, icon: Icon, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="border-b border-gray-100 last:border-0">
      <button onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-4 py-3 hover:bg-gray-50 transition-colors text-left">
        <Icon className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <span className="text-sm font-semibold text-gray-700 flex-1">{title}</span>
        <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }}>
            <div className="px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ── Mock data for realism ─────────────────────────────────────────────────────

const MOCK_PATIENT = {
  bloodType: 'O+',
  dob: '1992-07-15',
  allergies: ['Penicillin', 'Shellfish', 'Latex'],
  conditions: ['Hypertension (controlled)', 'Type 2 Diabetes (managed)'],
  emergencyContact: { name: 'Alex Johnson', relation: 'Spouse', phone: '+1 (555) 234-5678' },
  reports: [
    { name: 'Blood Panel - May 2026', date: '2026-05-01', type: 'Lab' },
    { name: 'Chest X-Ray - Mar 2026', date: '2026-03-12', type: 'Imaging' },
    { name: 'ECG Report - Jan 2026',  date: '2026-01-20', type: 'Cardiology' },
  ],
}

const MOCK_DOCTOR = {
  specialty: 'Cardiology',
  experience: '12 years',
  rating: 4.8,
  reviews: 234,
  consultFee: '$85',
  availableUntil: '6:00 PM',
  queueLoad: 4,
  maxQueue: 10,
  bio: 'Board-certified cardiologist with expertise in interventional cardiology and heart failure management.',
  timings: 'Mon–Fri  9 AM – 6 PM',
  qualifications: ['MBBS', 'MD Cardiology', 'FACC'],
}

// ── Patient Panel ──────────────────────────────────────────────────────────

function PatientProfile({ user, stats, status, setStatus }) {
  const completion = 72
  return (
    <>
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 px-4 pb-3">
        {[
          { label: 'Upcoming', value: stats.upcoming, color: 'text-blue-600' },
          { label: 'Completed', value: stats.completed, color: 'text-emerald-600' },
          { label: 'Cancelled', value: stats.cancelled, color: 'text-red-500' },
        ].map(s => (
          <div key={s.label} className="bg-gray-50 rounded-xl p-3 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-gray-400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Profile completion */}
      <div className="mx-4 mb-3 p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-center gap-3">
        <CompletionRing pct={completion} size={56} />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold text-gray-800">Profile {completion}% complete</div>
          <div className="text-xs text-gray-500 mt-0.5">Add emergency contact to complete</div>
          <div className="mt-2 h-1.5 bg-blue-100 rounded-full overflow-hidden">
            <motion.div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full"
              initial={{ width: 0 }} animate={{ width: `${completion}%` }} transition={{ duration: 0.8 }} />
          </div>
        </div>
      </div>

      {/* Expandable sections */}
      <Section title="Medical History" icon={Heart} defaultOpen>
        <div className="space-y-1.5">
          <div className="text-xs text-gray-400 mb-2">Blood type: <span className="font-semibold text-gray-700">{MOCK_PATIENT.bloodType}</span> · DOB: {new Date(MOCK_PATIENT.dob).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</div>
          {MOCK_PATIENT.conditions.map(c => (
            <div key={c} className="flex items-center gap-2 text-xs text-gray-600">
              <Activity className="w-3 h-3 text-amber-500 flex-shrink-0" />
              {c}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Allergies" icon={AlertTriangle}>
        <div className="flex flex-wrap gap-1.5">
          {MOCK_PATIENT.allergies.map(a => (
            <span key={a} className="badge bg-red-50 text-red-700 border border-red-100">{a}</span>
          ))}
        </div>
      </Section>

      <Section title="Emergency Contact" icon={Phone}>
        <div className="p-3 bg-orange-50 border border-orange-100 rounded-xl">
          <div className="text-sm font-semibold text-gray-800">{MOCK_PATIENT.emergencyContact.name}</div>
          <div className="text-xs text-gray-500">{MOCK_PATIENT.emergencyContact.relation}</div>
          <div className="text-xs font-mono text-orange-700 mt-1">{MOCK_PATIENT.emergencyContact.phone}</div>
        </div>
      </Section>

      <Section title="Medical Reports" icon={FileText}>
        <div className="space-y-2">
          {MOCK_PATIENT.reports.map(r => (
            <div key={r.name} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg border border-gray-100">
              <div>
                <div className="text-xs font-medium text-gray-800">{r.name}</div>
                <div className="text-xs text-gray-400">{r.date} · {r.type}</div>
              </div>
              <button className="text-xs text-blue-600 hover:text-blue-800 font-medium">View</button>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Prescriptions" icon={Pill}>
        <div className="text-xs text-gray-400 text-center py-2">
          Prescriptions from consultations will appear here.
        </div>
      </Section>
    </>
  )
}

// ── Doctor Panel ─────────────────────────────────────────────────────────────

function DoctorProfile({ user, stats, status, setStatus }) {
  const queuePct = (MOCK_DOCTOR.queueLoad / MOCK_DOCTOR.maxQueue) * 100
  return (
    <>
      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 px-4 pb-3">
        {[
          { label: 'Today', value: stats.upcoming, color: 'text-blue-600' },
          { label: 'Total', value: stats.completed + stats.upcoming, color: 'text-violet-600' },
          { label: 'Queue', value: MOCK_DOCTOR.queueLoad, color: 'text-amber-600' },
        ].map(s => (
          <div key={s.label} className="bg-gray-50 rounded-xl p-3 text-center">
            <div className={`text-xl font-bold ${s.color}`}>{s.value}</div>
            <div className="text-xs text-gray-400 mt-0.5">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Rating */}
      <div className="mx-4 mb-3 p-3 bg-amber-50 border border-amber-100 rounded-xl flex items-center gap-3">
        <div className="text-center">
          <div className="text-2xl font-extrabold text-amber-600">{MOCK_DOCTOR.rating}</div>
          <div className="flex mt-0.5">
            {[1,2,3,4,5].map(s => (
              <Star key={s} className={`w-3 h-3 ${s <= 4 ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} />
            ))}
          </div>
        </div>
        <div className="flex-1">
          <div className="text-sm font-semibold text-gray-800">{MOCK_DOCTOR.reviews} patient reviews</div>
          <div className="text-xs text-gray-500 mt-0.5">{MOCK_DOCTOR.experience} experience</div>
          <div className="text-xs text-gray-400">{MOCK_DOCTOR.consultFee} / consultation</div>
        </div>
      </div>

      {/* Queue load */}
      <div className="mx-4 mb-3">
        <div className="flex justify-between text-xs text-gray-500 mb-1">
          <span>Current queue load</span>
          <span className="font-semibold">{MOCK_DOCTOR.queueLoad}/{MOCK_DOCTOR.maxQueue}</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div className={`h-full rounded-full ${queuePct > 70 ? 'bg-red-500' : queuePct > 40 ? 'bg-amber-500' : 'bg-emerald-500'}`}
            initial={{ width: 0 }} animate={{ width: `${queuePct}%` }} transition={{ duration: 0.8 }} />
        </div>
      </div>

      <Section title="Specialization" icon={Stethoscope} defaultOpen>
        <div className="space-y-2">
          <div className="text-sm font-semibold text-blue-700">{MOCK_DOCTOR.specialty}</div>
          <p className="text-xs text-gray-500 leading-relaxed">{MOCK_DOCTOR.bio}</p>
          <div className="flex flex-wrap gap-1">
            {MOCK_DOCTOR.qualifications.map(q => (
              <span key={q} className="badge bg-blue-50 text-blue-700 border border-blue-100">{q}</span>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Consultation Timings" icon={Clock}>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">{MOCK_DOCTOR.timings}</span>
          </div>
          <div className="p-2 bg-emerald-50 border border-emerald-100 rounded-lg text-xs text-emerald-700">
            Available until {MOCK_DOCTOR.availableUntil} today
          </div>
        </div>
      </Section>

      <Section title="Availability Status" icon={Activity}>
        <div className="space-y-2">
          {[
            { value: 'available', label: 'Accepting patients', color: 'border-emerald-400 bg-emerald-50 text-emerald-700' },
            { value: 'emergency', label: 'Emergency only', color: 'border-red-400 bg-red-50 text-red-700' },
            { value: 'away', label: 'Away / On break', color: 'border-amber-400 bg-amber-50 text-amber-700' },
          ].map(opt => (
            <label key={opt.value} className={`flex items-center gap-3 p-2.5 border-2 rounded-xl cursor-pointer transition-all ${
              status === opt.value ? opt.color : 'border-gray-200 bg-white text-gray-600'
            }`}>
              <input type="radio" name="docStatus" value={opt.value}
                checked={status === opt.value}
                onChange={e => setStatus(e.target.value)}
                className="sr-only" />
              <div className={`w-3 h-3 rounded-full border-2 flex-shrink-0 ${status === opt.value ? 'border-current bg-current' : 'border-gray-300'}`} />
              <span className="text-xs font-medium">{opt.label}</span>
            </label>
          ))}
        </div>
      </Section>
    </>
  )
}

// ── Main Export ───────────────────────────────────────────────────────────────

export default function ProfilePanel({ open, onClose }) {
  const { user, logout, isDoctor, isPatient } = useAuth()
  const navigate = useNavigate()
  const [status, setStatus]   = useState('online')
  const [docStatus, setDocStatus] = useState('available')
  const [stats, setStats]     = useState({ upcoming: 0, completed: 0, cancelled: 0 })
  const panelRef = useRef(null)

  // Load appointment stats
  useEffect(() => {
    if (!open) return
    const fn = isDoctor ? getDoctorAppointments : getMyAppointments
    fn().then(r => {
      const appts = r.data
      setStats({
        upcoming:  appts.filter(a => a.status === 'CONFIRMED' || a.status === 'PENDING').length,
        completed: appts.filter(a => a.status === 'COMPLETED').length,
        cancelled: appts.filter(a => a.status === 'CANCELLED').length,
      })
    }).catch(() => {})
  }, [open, isDoctor])

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) onClose()
    }
    if (open) document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open, onClose])

  const handleLogout = () => { logout(); navigate('/login'); onClose() }

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40" />

          {/* Panel */}
          <motion.div ref={panelRef}
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 h-full w-[380px] bg-white shadow-2xl z-50 flex flex-col overflow-hidden">

            {/* Header */}
            <div className="bg-gradient-to-br from-blue-600 to-cyan-500 p-5 flex-shrink-0">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Avatar name={user?.fullName} size="lg" />
                    <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                      status === 'online' ? 'bg-emerald-400' : status === 'away' ? 'bg-amber-400' : 'bg-gray-400'
                    }`} />
                  </div>
                  <div>
                    <div className="text-white font-bold text-base">{user?.fullName}</div>
                    <div className="text-blue-100 text-xs">{user?.email}</div>
                    <div className="mt-1">
                      <StatusDot status={status} />
                    </div>
                  </div>
                </div>
                <button onClick={onClose}
                  className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Status selector (patient) */}
              {isPatient && (
                <div className="flex gap-2">
                  {[
                    { value: 'online',  label: 'Online',  color: 'bg-emerald-500' },
                    { value: 'away',    label: 'Away',    color: 'bg-amber-400' },
                    { value: 'offline', label: 'Offline', color: 'bg-gray-500' },
                  ].map(s => (
                    <button key={s.value} onClick={() => setStatus(s.value)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                        status === s.value ? 'bg-white text-gray-800 shadow' : 'bg-white/20 text-white hover:bg-white/30'
                      }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${s.color}`} />
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Role badge */}
              <div className="mt-3 inline-flex items-center gap-1.5 bg-white/20 rounded-full px-3 py-1">
                {isDoctor ? <Stethoscope className="w-3 h-3 text-white" /> : <Shield className="w-3 h-3 text-white" />}
                <span className="text-xs font-semibold text-white">{user?.role}</span>
              </div>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto">
              {isDoctor
                ? <DoctorProfile user={user} stats={stats} status={docStatus} setStatus={setDocStatus} />
                : <PatientProfile user={user} stats={stats} status={status} setStatus={setStatus} />
              }
            </div>

            {/* Footer actions */}
            <div className="flex-shrink-0 border-t border-gray-100 p-3 space-y-1">
              <button onClick={() => { navigate('/settings'); onClose() }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors">
                <Settings className="w-4 h-4 text-gray-400" />
                Account settings
                <ChevronRight className="w-4 h-4 text-gray-300 ml-auto" />
              </button>
              <button onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-colors">
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
