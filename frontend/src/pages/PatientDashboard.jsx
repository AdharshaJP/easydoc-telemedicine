import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getMyAppointments, cancelAppointment } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar, LiveDot } from '../components/Layout'
import { PatientEmergencyModal } from '../components/EmergencyModal'
import {
  CalendarPlus, Clock, CheckCircle, XCircle, AlertTriangle,
  ChevronRight, Stethoscope, Calendar, Brain, Zap, Video,
  Pill
} from 'lucide-react'
import toast from 'react-hot-toast'

const STATUS_CONFIG = {
  CONFIRMED:  { color: 'text-emerald-700 bg-emerald-50 border-emerald-200', dot: 'bg-emerald-500', icon: CheckCircle },
  PENDING:    { color: 'text-amber-700 bg-amber-50 border-amber-200',       dot: 'bg-amber-500',   icon: Clock },
  COMPLETED:  { color: 'text-gray-600 bg-gray-50 border-gray-200',          dot: 'bg-gray-400',    icon: CheckCircle },
  CANCELLED:  { color: 'text-red-600 bg-red-50 border-red-200',             dot: 'bg-red-500',     icon: XCircle },
}

function StatCard({ icon: Icon, label, value, sub, color }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="card p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${color}`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <div className="text-2xl font-bold text-gray-900">{value}</div>
        <div className="text-xs font-medium text-gray-500">{label}</div>
        {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
      </div>
    </motion.div>
  )
}

export default function PatientDashboard() {
  const { user }      = useAuth()
  const navigate      = useNavigate()
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading]           = useState(true)
  const [emergencyOpen, setEmergency]   = useState(false)

  const load = () => {
    getMyAppointments()
      .then(r => setAppointments(r.data))
      .catch(() => toast.error('Could not load appointments.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const handleCancel = async (id) => {
    if (!confirm('Cancel this appointment?')) return
    try {
      await cancelAppointment(id)
      toast.success('Appointment cancelled.')
      load()
    } catch (err) {
      toast.error(err.response?.data?.error ?? 'Cancel failed.')
    }
  }

  const handleJoin = (appt) => {
    const params = new URLSearchParams({
      doctor:  appt.doctorName,
      patient: user?.fullName ?? 'Patient',
    })
    if (appt.meetingLink) params.set('room', appt.meetingLink.split('/').pop())
    navigate(`/consultation/${appt.id}?${params.toString()}`)
  }

  const upcoming = appointments.filter(a => a.status === 'CONFIRMED' || a.status === 'PENDING')
  const past     = appointments.filter(a => a.status === 'COMPLETED' || a.status === 'CANCELLED')
  const nextAppt = upcoming[0]

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Welcome hero */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="bg-gradient-to-r from-blue-600 to-cyan-500 rounded-2xl p-6 text-white relative overflow-hidden">
        <div className="absolute right-0 top-0 w-64 h-full opacity-10">
          <Stethoscope className="w-64 h-64 absolute -right-8 -top-8" />
        </div>
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-3">
            <Avatar name={user?.fullName} size="md" />
            <div>
              <p className="text-blue-100 text-sm">Good to see you,</p>
              <h1 className="text-xl font-bold">{user?.fullName}</h1>
            </div>
          </div>
          <p className="text-blue-100 text-sm mb-4">
            {upcoming.length === 0
              ? "You have no upcoming appointments."
              : `You have ${upcoming.length} upcoming appointment${upcoming.length > 1 ? 's' : ''}.`}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/book"
              className="inline-flex items-center gap-2 bg-white text-blue-600 font-semibold text-sm px-5 py-2.5 rounded-xl hover:bg-blue-50 transition-colors shadow-sm">
              <CalendarPlus className="w-4 h-4" />
              Book appointment
            </Link>
            {/* Emergency button */}
            <motion.button
              animate={{ boxShadow: ['0 0 0 0 rgba(239,68,68,0.4)', '0 0 0 8px rgba(239,68,68,0)', '0 0 0 0 rgba(239,68,68,0.4)'] }}
              transition={{ duration: 2, repeat: Infinity }}
              onClick={() => setEmergency(true)}
              className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition-colors shadow-sm">
              <AlertTriangle className="w-4 h-4" />
              Emergency
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Calendar}    label="Upcoming"  value={upcoming.length}                                     color="bg-blue-50 text-blue-600" />
        <StatCard icon={CheckCircle} label="Completed" value={past.filter(a => a.status === 'COMPLETED').length}  color="bg-emerald-50 text-emerald-600" />
        <StatCard icon={XCircle}     label="Cancelled" value={past.filter(a => a.status === 'CANCELLED').length}  color="bg-red-50 text-red-500" />
        <StatCard icon={Brain}       label="AI Score"  value={nextAppt?.aiPriorityScore ?? '—'} sub={nextAppt ? 'priority' : 'book to see'} color="bg-purple-50 text-purple-600" />
      </div>

      {/* Next appointment spotlight */}
      {nextAppt && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }}
          className="card p-5 border-l-4 border-blue-500">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide">Next appointment</p>
              <h3 className="text-lg font-bold text-gray-900 mt-0.5">Dr. {nextAppt.doctorName}</h3>
              <p className="text-sm text-gray-500">{nextAppt.doctorSpecialty}</p>
            </div>
            <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-100 px-3 py-1.5 rounded-full">
              <LiveDot color="emerald" />
              <span className="text-xs font-semibold text-emerald-700">Confirmed</span>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-gray-600 flex-wrap">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-gray-400" />
              {new Date(nextAppt.slotStart).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
            </div>
            <div className="flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-gray-400" />
              {new Date(nextAppt.slotStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
            {nextAppt.predictedWaitMinutes != null && (
              <div className="flex items-center gap-1.5 text-purple-600">
                <Brain className="w-4 h-4" />
                ~{nextAppt.predictedWaitMinutes} min wait
              </div>
            )}
          </div>
          <div className="mt-4">
            <button onClick={() => handleJoin(nextAppt)}
              className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors">
              <Video className="w-4 h-4" />
              Join consultation
            </button>
          </div>
        </motion.div>
      )}

      {/* Upcoming appointments */}
      <div className="card">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h2 className="section-title">Upcoming appointments</h2>
          <Link to="/book" className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1">
            Book new <ChevronRight className="w-3 h-3" />
          </Link>
        </div>
        <div className="divide-y divide-gray-50">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2].map(i => <div key={i} className="skeleton h-16 rounded-xl" />)}
            </div>
          ) : upcoming.length === 0 ? (
            <div className="p-12 text-center">
              <CalendarPlus className="w-10 h-10 text-gray-200 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-3">No upcoming appointments</p>
              <Link to="/book" className="btn-primary inline-flex items-center gap-2 text-xs py-2 px-4">
                <CalendarPlus className="w-3 h-3" /> Book now
              </Link>
            </div>
          ) : (
            <AnimatePresence>
              {upcoming.map((appt, i) => (
                <ApptRow key={appt.id} appt={appt} onCancel={handleCancel} onJoin={handleJoin} index={i} />
              ))}
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { to: '/book',          icon: CalendarPlus, label: 'Book appointment',  desc: 'Find a doctor & book a slot',     color: 'text-blue-600 bg-blue-50' },
          { to: '/ai',            icon: Brain,        label: 'AI assistant',       desc: 'Symptom checker & specialist match', color: 'text-purple-600 bg-purple-50' },
          { to: '/queue',         icon: Zap,          label: 'Queue status',        desc: 'Real-time priority queue',         color: 'text-amber-600 bg-amber-50' },
          { to: '/prescriptions', icon: Pill,         label: 'Prescriptions',      desc: 'View your prescription history',  color: 'text-teal-600 bg-teal-50' },
        ].map(item => (
          <Link key={item.to} to={item.to}
            className="card card-hover p-5 flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${item.color}`}>
              <item.icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-gray-900">{item.label}</div>
              <div className="text-xs text-gray-400 mt-0.5 leading-tight">{item.desc}</div>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 ml-auto flex-shrink-0" />
          </Link>
        ))}
      </div>

      {/* History */}
      {past.length > 0 && (
        <div className="card">
          <div className="p-5 border-b border-gray-100">
            <h2 className="section-title">Past appointments</h2>
          </div>
          <div className="divide-y divide-gray-50">
            {past.map((appt, i) => <ApptRow key={appt.id} appt={appt} index={i} />)}
          </div>
        </div>
      )}

      {/* Emergency modal */}
      <PatientEmergencyModal open={emergencyOpen} onClose={() => setEmergency(false)} />
    </div>
  )
}

function ApptRow({ appt, onCancel, onJoin, index }) {
  const start = new Date(appt.slotStart)
  const sc    = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.PENDING
  const StatusIcon = sc.icon

  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.05 }}
      className="flex items-center gap-4 p-4 hover:bg-gray-50 transition-colors"
    >
      <Avatar name={appt.doctorName} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-gray-900">Dr. {appt.doctorName}</span>
          {appt.urgency === 'EMERGENCY' && (
            <span className="badge bg-red-100 text-red-700 text-xs">Emergency</span>
          )}
        </div>
        <div className="text-xs text-gray-500 mt-0.5">{appt.doctorSpecialty}</div>
        <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            {start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
          </span>
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
          {appt.predictedWaitMinutes != null && (
            <span className="flex items-center gap-1 text-purple-500">
              <Brain className="w-3 h-3" />~{appt.predictedWaitMinutes}m
            </span>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <span className={`badge border ${sc.color}`}>
          <StatusIcon className="w-3 h-3" />
          {appt.status}
        </span>
        {onJoin && appt.status === 'CONFIRMED' && (
          <button onClick={() => onJoin(appt)}
            className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-800 font-semibold px-2 py-1 hover:bg-emerald-50 rounded-lg transition-colors">
            <Video className="w-3 h-3" /> Join
          </button>
        )}
        {onCancel && appt.status === 'CONFIRMED' && (
          <button onClick={() => onCancel(appt.id)}
            className="text-xs text-red-500 hover:text-red-700 font-medium px-2 py-1 hover:bg-red-50 rounded-lg transition-colors">
            Cancel
          </button>
        )}
      </div>
    </motion.div>
  )
}
