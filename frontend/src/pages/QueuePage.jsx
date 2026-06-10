import { useEffect, useState } from 'react'
import { getMyAppointments } from '../api/client'
import { useWebSocket } from '../hooks/useWebSocket'
import { motion, AnimatePresence } from 'framer-motion'
import { LiveDot, Avatar } from '../components/Layout'
import { AlertTriangle, Clock, CheckCircle, Activity, Wifi, Brain, Users } from 'lucide-react'
import toast from 'react-hot-toast'

const URGENCY_RANK = { EMERGENCY: 1, NORMAL: 2, ROUTINE: 3 }

const URGENCY_CONFIG = {
  EMERGENCY: {
    dot: 'bg-red-500', badge: 'bg-red-100 text-red-700 border-red-200',
    bar: 'bg-gradient-to-r from-red-500 to-rose-400',
    card: 'border-l-red-500', icon: AlertTriangle, label: 'Emergency'
  },
  NORMAL: {
    dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700 border-amber-200',
    bar: 'bg-gradient-to-r from-amber-500 to-orange-400',
    card: 'border-l-amber-500', icon: Clock, label: 'Normal'
  },
  ROUTINE: {
    dot: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    bar: 'bg-gradient-to-r from-emerald-500 to-teal-400',
    card: 'border-l-emerald-500', icon: CheckCircle, label: 'Routine'
  },
}

export default function QueuePage() {
  const [appointments, setAppointments] = useState([])
  const [loading, setLoading]           = useState(true)
  const [lastUpdate, setLastUpdate]     = useState(null)

  const load = () => {
    getMyAppointments()
      .then(r => {
        setAppointments(r.data.filter(a => a.status === 'CONFIRMED' || a.status === 'PENDING'))
        setLastUpdate(new Date())
      })
      .catch(() => toast.error('Could not load queue.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  useWebSocket(['/topic/slots/all'], () => {
    load()
    toast('Queue updated', { icon: '🔄', duration: 2000 })
  }, true)

  const sorted = [...appointments].sort((a, b) => {
    const rankDiff = (URGENCY_RANK[a.urgency] ?? 99) - (URGENCY_RANK[b.urgency] ?? 99)
    return rankDiff !== 0 ? rankDiff : new Date(a.slotStart) - new Date(b.slotStart)
  })

  const emergencyCount = sorted.filter(a => a.urgency === 'EMERGENCY').length
  const normalCount    = sorted.filter(a => a.urgency === 'NORMAL').length
  const routineCount   = sorted.filter(a => a.urgency === 'ROUTINE').length

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Live Queue</h1>
          <p className="text-sm text-gray-500 mt-1">Priority scheduling — EMERGENCY first, then by time</p>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
          <Wifi className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-semibold text-emerald-700">Live</span>
          <LiveDot color="emerald" />
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Emergency', value: emergencyCount, color: 'bg-red-50 border-red-100', text: 'text-red-600', icon: AlertTriangle },
          { label: 'Normal', value: normalCount, color: 'bg-amber-50 border-amber-100', text: 'text-amber-600', icon: Clock },
          { label: 'Routine', value: routineCount, color: 'bg-emerald-50 border-emerald-100', text: 'text-emerald-600', icon: CheckCircle },
        ].map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className={`card border ${s.color} p-4 text-center`}>
            <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.text}`} />
            <div className={`text-2xl font-bold ${s.text}`}>{s.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{s.label}</div>
          </motion.div>
        ))}
      </div>

      {/* Algorithm explainer */}
      <div className="bg-gradient-to-r from-violet-50 to-purple-50 border border-violet-100 rounded-xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <Activity className="w-4 h-4 text-violet-600" />
          <span className="text-sm font-semibold text-violet-800">OS Priority Scheduling Algorithm</span>
        </div>
        <p className="text-xs text-violet-600">
          Queue is sorted by urgency weight (EMERGENCY=1, NORMAL=2, ROUTINE=3), then by scheduled time —
          mirroring preemptive priority scheduling used in operating systems.
        </p>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-20 rounded-2xl" />)}
        </div>
      ) : sorted.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="card p-12 text-center">
          <Users className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-500">No active appointments in queue</p>
          <p className="text-xs text-gray-400 mt-1">Book an appointment to join the queue</p>
        </motion.div>
      ) : (
        <div className="space-y-3">
          <AnimatePresence>
            {sorted.map((appt, idx) => {
              const uc = URGENCY_CONFIG[appt.urgency] ?? URGENCY_CONFIG.NORMAL
              const UIcon = uc.icon
              const start = new Date(appt.slotStart)

              return (
                <motion.div key={appt.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ delay: idx * 0.04 }}
                  layout
                  className={`card border-l-4 ${uc.card} p-4 flex items-center gap-4`}>

                  {/* Position badge */}
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg font-extrabold flex-shrink-0 ${
                    idx === 0 ? 'bg-blue-600 text-white shadow-glow-blue' : 'bg-gray-100 text-gray-400'
                  }`}>
                    #{idx + 1}
                  </div>

                  {/* Priority bar */}
                  <div className="flex-shrink-0 hidden sm:flex flex-col gap-1 items-center">
                    <div className={`w-2 h-10 rounded-full ${uc.bar}`} />
                  </div>

                  <Avatar name={appt.doctorName} size="sm" />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-gray-900">Dr. {appt.doctorName}</span>
                      {idx === 0 && (
                        <span className="badge bg-blue-100 text-blue-700">Next up</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
                      <span>{start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {appt.predictedWaitMinutes != null && (
                        <span className="flex items-center gap-1 text-purple-500">
                          <Brain className="w-3 h-3" />
                          ~{appt.predictedWaitMinutes}m wait
                        </span>
                      )}
                    </div>
                  </div>

                  <div className={`badge border ${uc.badge} flex-shrink-0`}>
                    <UIcon className="w-3 h-3" />
                    {uc.label}
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {lastUpdate && (
        <p className="text-center text-xs text-gray-400">
          Last updated: {lastUpdate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </p>
      )}
    </div>
  )
}
