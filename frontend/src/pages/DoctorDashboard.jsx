import { useEffect, useState, useRef } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { getDoctorAppointments, getDoctorProfile, respondToEmergency } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useWebSocket } from '../hooks/useWebSocket'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar, LiveDot } from '../components/Layout'
import { DoctorEmergencyPopup } from '../components/EmergencyModal'
import {
  Calendar, Clock, Users, CheckCircle, AlertTriangle,
  TrendingUp, Activity, ChevronRight, Wifi, Video,
  Pill, CalendarDays
} from 'lucide-react'
import toast from 'react-hot-toast'

const URGENCY_CONFIG = {
  EMERGENCY: { badge: 'bg-red-100 text-red-700 border-red-200',     dot: 'bg-red-500',     icon: AlertTriangle },
  NORMAL:    { badge: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500',   icon: Clock },
  ROUTINE:   { badge: 'bg-emerald-100 text-emerald-700 border-emerald-200', dot: 'bg-emerald-500', icon: CheckCircle },
}

function StatCard({ icon: Icon, label, value, trend, color, delay }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay }} className="card p-5">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        {trend != null && (
          <span className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
            <TrendingUp className="w-3 h-3" />+{trend}%
          </span>
        )}
      </div>
      <div className="text-2xl font-bold text-gray-900">{value}</div>
      <div className="text-xs text-gray-500 mt-0.5">{label}</div>
    </motion.div>
  )
}

export default function DoctorDashboard() {
  const { user }    = useAuth()
  const navigate    = useNavigate()

  const [profile,      setProfile]      = useState(null)
  const [appointments, setAppointments] = useState([])
  const [loading,      setLoading]      = useState(true)
  const [wsConnected,  setWsConnected]  = useState(false)
  const [emergency,    setEmergency]    = useState(null) // incoming WS emergency popup data

  const load = () => {
    getDoctorAppointments()
      .then(r => setAppointments(r.data))
      .catch(() => toast.error('Could not load schedule.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    getDoctorProfile()
      .then(r => setProfile(r.data))
      .catch(() => {})
    load()
  }, [])

  // Single connection for both slot updates and emergency notifications
  useWebSocket(
    profile
      ? [`/topic/slots/${profile.id}`, `/topic/emergency/${profile.id}`]
      : [],
    (msg) => {
      setWsConnected(true)
      if (msg.appointmentId && msg.patientName) {
        // Emergency request from patient
        setEmergency({
          appointmentId: msg.appointmentId,
          patientName:   msg.patientName,
          symptoms:      msg.symptoms,
          urgencyScore:  msg.urgencyScore,
          priorityLevel: msg.priorityLevel,
          slotStart:     msg.slotStart,
          meetingLink:   msg.meetingLink,
        })
      } else {
        // Slot status update → refresh appointments
        load()
      }
    },
    !!profile
  )

  const handleAcceptEmergency = async () => {
    if (!emergency) return
    try {
      await respondToEmergency(emergency.appointmentId, 'accept')
      toast.success('Emergency accepted — starting consultation…')
      const params = new URLSearchParams({
        patient: emergency.patientName,
        doctor:  'Dr. ' + user?.fullName,
      })
      if (emergency.meetingLink) params.set('room', emergency.meetingLink.split('/').pop())
      setEmergency(null)
      load()
      navigate(`/consultation/${emergency.appointmentId}?${params.toString()}`)
    } catch {
      toast.error('Could not accept emergency.')
    }
  }

  const handleDeclineEmergency = async () => {
    if (!emergency) return
    try {
      await respondToEmergency(emergency.appointmentId, 'decline')
      toast('Emergency declined', { icon: '⚠️' })
      setEmergency(null)
      load()
    } catch {
      setEmergency(null)
    }
  }

  const handleJoin = (appt) => {
    const params = new URLSearchParams({
      patient: appt.patientName,
      doctor:  'Dr. ' + user?.fullName,
    })
    if (appt.meetingLink) params.set('room', appt.meetingLink.split('/').pop())
    navigate(`/consultation/${appt.id}?${params.toString()}`)
  }

  const now             = new Date()
  const today           = appointments.filter(a => new Date(a.slotStart).toDateString() === now.toDateString())
  const upcoming        = appointments.filter(a => new Date(a.slotStart) > now && a.status === 'CONFIRMED')
  const emergency_appts = appointments.filter(a => a.urgency === 'EMERGENCY' && (a.status === 'CONFIRMED' || a.status === 'PENDING'))
  const confirmed       = appointments.filter(a => a.status === 'CONFIRMED')

  const sorted = [...appointments].sort((a, b) => {
    const urgRank = { EMERGENCY: 0, NORMAL: 1, ROUTINE: 2 }
    const ud = (urgRank[a.urgency] ?? 1) - (urgRank[b.urgency] ?? 1)
    return ud !== 0 ? ud : new Date(a.slotStart) - new Date(b.slotStart)
  })

  const specialty = profile?.specialty ?? user?.specialty ?? ''

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={user?.fullName} size="lg" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dr. {user?.fullName}</h1>
            <div className="flex items-center gap-2 mt-1">
              {specialty && (
                <span className="text-xs font-medium text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">
                  {specialty}
                </span>
              )}
              <div className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                wsConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'
              }`}>
                <Wifi className="w-3 h-3" />
                {wsConnected ? 'Live updates' : 'Connecting…'}
              </div>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {emergency_appts.length > 0 && (
            <motion.div animate={{ scale: [1, 1.03, 1] }} transition={{ repeat: Infinity, duration: 2 }}
              className="bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600" />
              <span className="text-sm font-bold text-red-700">{emergency_appts.length} Emergency</span>
            </motion.div>
          )}
        </div>
      </motion.div>

      {/* Quick nav */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { to: '/schedule',      icon: CalendarDays, label: 'Manage Schedule', desc: 'Update availability & slots', color: 'text-blue-600 bg-blue-50' },
          { to: '/prescriptions', icon: Pill,         label: 'Prescriptions',   desc: 'Issue & manage prescriptions', color: 'text-violet-600 bg-violet-50' },
          { to: '/notifications', icon: Activity,     label: 'Notifications',   desc: 'Patient messages & alerts',   color: 'text-amber-600 bg-amber-50' },
        ].map(item => (
          <Link key={item.to} to={item.to}
            className="card card-hover p-4 flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
              <item.icon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-gray-900">{item.label}</div>
              <div className="text-xs text-gray-400">{item.desc}</div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 ml-auto" />
          </Link>
        ))}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Calendar}      label="Today's appts"  value={today.length}            color="bg-blue-50 text-blue-600"       delay={0} />
        <StatCard icon={CheckCircle}   label="Confirmed"      value={confirmed.length}        color="bg-emerald-50 text-emerald-600" delay={0.05} trend={12} />
        <StatCard icon={AlertTriangle} label="Emergencies"    value={emergency_appts.length}  color="bg-red-50 text-red-500"         delay={0.1} />
        <StatCard icon={Users}         label="Total patients" value={appointments.length}     color="bg-violet-50 text-violet-600"   delay={0.15} />
      </div>

      {/* Today's schedule */}
      {today.length > 0 && (
        <div className="card">
          <div className="flex items-center justify-between p-5 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <h2 className="section-title">Today's schedule</h2>
              <div className="flex items-center gap-1.5 bg-blue-50 border border-blue-100 rounded-full px-2.5 py-1">
                <LiveDot color="blue" />
                <span className="text-xs font-semibold text-blue-700">{today.length} appointments</span>
              </div>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            <AnimatePresence>
              {today.map((appt, i) => (
                <ApptRow key={appt.id} appt={appt} index={i} onJoin={handleJoin}
                  onRespond={appt.status === 'PENDING' ? (action) => handleRespond(appt.id, action) : null} />
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* All appointments */}
      <div className="card">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="section-title">All appointments</h2>
          <span className="text-xs text-gray-400">Priority sorted</span>
        </div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="skeleton h-16 rounded-xl" />)}
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-12 text-center">
            <Users className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm text-gray-400">No appointments yet</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {sorted.map((appt, i) => (
              <ApptRow key={appt.id} appt={appt} index={i} onJoin={handleJoin}
                onRespond={appt.status === 'PENDING' ? async (action) => {
                  try {
                    await respondToEmergency(appt.id, action)
                    toast.success(action === 'accept' ? 'Emergency accepted.' : 'Emergency declined.')
                    load()
                    if (action === 'accept') {
                      const params = new URLSearchParams({
                        patient: appt.patientName,
                        doctor:  'Dr. ' + user?.fullName,
                      })
                      if (appt.meetingLink) params.set('room', appt.meetingLink.split('/').pop())
                      navigate(`/consultation/${appt.id}?${params.toString()}`)
                    }
                  } catch {
                    toast.error('Could not respond to appointment.')
                  }
                } : null}
              />
            ))}
          </div>
        )}
      </div>

      {/* Emergency popup — appears when WS emergency arrives */}
      <DoctorEmergencyPopup
        emergency={emergency}
        onAccept={handleAcceptEmergency}
        onReject={handleDeclineEmergency}
      />
    </div>
  )
}

function ApptRow({ appt, index, onJoin, onRespond }) {
  const start = new Date(appt.slotStart)
  const uc    = URGENCY_CONFIG[appt.urgency] ?? URGENCY_CONFIG.NORMAL
  const UIcon = uc.icon
  const isPast = start < new Date()

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.03 }}
      className={`flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors ${isPast ? 'opacity-60' : ''}`}>
      <div className="w-1 self-stretch rounded-full flex-shrink-0" style={{
        background: appt.urgency === 'EMERGENCY' ? '#ef4444' : appt.urgency === 'NORMAL' ? '#f59e0b' : '#10b981'
      }} />
      <div className="w-16 text-center flex-shrink-0">
        <div className="text-sm font-bold text-gray-900">
          {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </div>
        <div className="text-xs text-gray-400">
          {start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </div>
      </div>
      <Avatar name={appt.patientName} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-gray-900">{appt.patientName}</div>
        {appt.notes && (
          <div className="text-xs text-gray-400 truncate mt-0.5">{appt.notes}</div>
        )}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`badge border ${uc.badge}`}>
          <UIcon className="w-3 h-3" />
          {appt.urgency}
        </span>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
          appt.status === 'CONFIRMED' ? 'bg-emerald-100 text-emerald-700'
          : appt.status === 'CANCELLED' ? 'bg-red-100 text-red-600'
          : appt.status === 'COMPLETED' ? 'bg-gray-100 text-gray-500'
          : 'bg-amber-100 text-amber-700'
        }`}>
          {appt.status}
        </span>
        {appt.status === 'CONFIRMED' && onJoin && (
          <button onClick={() => onJoin(appt)}
            className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-800 font-semibold px-2 py-1 hover:bg-emerald-50 rounded-lg transition-colors">
            <Video className="w-3 h-3" /> Start
          </button>
        )}
        {appt.status === 'PENDING' && onRespond && (
          <div className="flex gap-1">
            <button onClick={() => onRespond('accept')}
              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-2 py-1 rounded-lg transition-colors">
              Accept
            </button>
            <button onClick={() => onRespond('decline')}
              className="text-xs border border-red-200 hover:bg-red-50 text-red-600 font-semibold px-2 py-1 rounded-lg transition-colors">
              Decline
            </button>
          </div>
        )}
      </div>
    </motion.div>
  )
}
