import { useEffect, useState } from 'react'
import { getNotifications, markNotifRead, markAllRead } from '../api/client'
import { useWebSocket } from '../hooks/useWebSocket'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, BellOff, CheckCircle2, XCircle, Clock, Bot,
  Info, CheckCheck, Filter
} from 'lucide-react'
import toast from 'react-hot-toast'

const TYPE_CONFIG = {
  APPOINTMENT_BOOKED:    { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50', border: 'border-emerald-100', label: 'Booked' },
  APPOINTMENT_CONFIRMED: { icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50', border: 'border-emerald-100', label: 'Confirmed' },
  APPOINTMENT_CANCELLED: { icon: XCircle,      color: 'text-red-600 bg-red-50',         border: 'border-red-100',     label: 'Cancelled' },
  APPOINTMENT_REMINDER:  { icon: Clock,         color: 'text-blue-600 bg-blue-50',       border: 'border-blue-100',    label: 'Reminder' },
  AI_RECOMMENDATION:     { icon: Bot,           color: 'text-violet-600 bg-violet-50',   border: 'border-violet-100',  label: 'AI' },
  SYSTEM:                { icon: Info,          color: 'text-gray-600 bg-gray-100',      border: 'border-gray-200',    label: 'System' },
}

const FILTERS = ['All', 'Unread', 'Appointments', 'AI']

export default function NotificationsPage() {
  const { user }              = useAuth()
  const [notifs, setNotifs]   = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('All')

  const load = () => {
    getNotifications()
      .then(r => setNotifs(r.data))
      .catch(() => toast.error('Could not load notifications.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  useWebSocket(
    [`/user/${user?.email}/notifications`],
    (msg) => { toast(msg.title, { icon: '🔔' }); load() },
    !!user
  )

  const handleMarkRead = async (id) => {
    await markNotifRead(id)
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  }

  const handleMarkAll = async () => {
    await markAllRead()
    setNotifs(prev => prev.map(n => ({ ...n, read: true })))
    toast.success('All marked as read.')
  }

  const filtered = notifs.filter(n => {
    if (filter === 'Unread') return !n.read
    if (filter === 'Appointments') return n.type?.startsWith('APPOINTMENT')
    if (filter === 'AI') return n.type === 'AI_RECOMMENDATION'
    return true
  })

  const unreadCount = notifs.filter(n => !n.read).length

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          {unreadCount > 0 && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }}
              className="bg-red-500 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </motion.span>
          )}
        </div>
        {unreadCount > 0 && (
          <button onClick={handleMarkAll}
            className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-medium px-3 py-1.5 hover:bg-blue-50 rounded-lg transition-colors">
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </motion.div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <Filter className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <div className="flex gap-2 flex-wrap">
          {FILTERS.map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}>
              {f}
              {f === 'Unread' && unreadCount > 0 && ` (${unreadCount})`}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-20 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          className="card p-12 text-center">
          <BellOff className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-sm font-medium text-gray-500">
            {filter === 'All' ? 'No notifications yet' : `No ${filter.toLowerCase()} notifications`}
          </p>
        </motion.div>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {filtered.map((n, i) => {
              const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.SYSTEM
              const NIcon = cfg.icon
              const time = new Date(n.createdAt)
              const isRecent = Date.now() - time < 5 * 60 * 1000

              return (
                <motion.div key={n.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ delay: i * 0.03 }}
                  className={`card flex gap-3 p-4 transition-all ${
                    !n.read ? 'border-blue-200 bg-blue-50/20' : ''
                  }`}>
                  {/* Icon */}
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${cfg.color} border ${cfg.border}`}>
                    <NIcon className="w-4 h-4" />
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-gray-900">{n.title}</span>
                        {isRecent && (
                          <span className="badge bg-blue-100 text-blue-700 text-xs">New</span>
                        )}
                        {!n.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 flex-shrink-0" />
                        )}
                      </div>
                      {!n.read && (
                        <button onClick={() => handleMarkRead(n.id)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium flex-shrink-0 whitespace-nowrap">
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{n.message}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      <span className={`badge border text-xs ${cfg.color} ${cfg.border}`}>{cfg.label}</span>
                      <span className="text-xs text-gray-400">
                        {time.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        {' · '}
                        {time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
