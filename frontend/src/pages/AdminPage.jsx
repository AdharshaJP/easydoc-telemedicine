import { useEffect, useState } from 'react'
import axios from 'axios'
import { motion } from 'framer-motion'
import {
  BarChart3, Users, Calendar, Activity, Shield,
  Server, Cpu, Database, Radio, Key, TrendingUp,
  AlertTriangle, CheckCircle, Clock
} from 'lucide-react'
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'
import { LiveDot } from '../components/Layout'
import toast from 'react-hot-toast'

const api = axios.create({ baseURL: '/api' })
api.interceptors.request.use(cfg => {
  const t = localStorage.getItem('easydoc_token')
  if (t) cfg.headers.Authorization = `Bearer ${t}`
  return cfg
})

const MOCK_WEEKLY = [
  { day: 'Mon', appointments: 24, cancelled: 3 },
  { day: 'Tue', appointments: 31, cancelled: 2 },
  { day: 'Wed', appointments: 28, cancelled: 5 },
  { day: 'Thu', appointments: 42, cancelled: 1 },
  { day: 'Fri', appointments: 38, cancelled: 4 },
  { day: 'Sat', appointments: 19, cancelled: 2 },
  { day: 'Sun', appointments: 14, cancelled: 1 },
]

const MOCK_URGENCY = [
  { name: 'Emergency', value: 12, color: '#ef4444' },
  { name: 'Normal',    value: 58, color: '#f59e0b' },
  { name: 'Routine',   value: 30, color: '#10b981' },
]

const ARCH_ITEMS = [
  { icon: Key,      label: 'Slot locking',  value: 'Redis SET NX EX 120s', color: 'text-red-500 bg-red-50' },
  { icon: Radio,    label: 'Event bus',     value: 'RabbitMQ topic exchange', color: 'text-orange-500 bg-orange-50' },
  { icon: Activity, label: 'Real-time',     value: 'STOMP/SockJS WebSocket', color: 'text-blue-500 bg-blue-50' },
  { icon: Shield,   label: 'Auth',          value: 'JWT HS256 · 24h TTL · RBAC', color: 'text-violet-500 bg-violet-50' },
  { icon: Cpu,      label: 'AI service',    value: 'FastAPI · RandomForest · LR', color: 'text-purple-500 bg-purple-50' },
  { icon: Database, label: 'Database',      value: 'PostgreSQL · Hibernate JPA', color: 'text-teal-500 bg-teal-50' },
]

function StatCard({ icon: Icon, label, value, sub, color, delay }) {
  return (
    <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ delay }} className="card p-5">
      <div className="flex items-start justify-between mb-3">
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <TrendingUp className="w-4 h-4 text-emerald-500" />
      </div>
      <div className="text-3xl font-extrabold text-gray-900">{value ?? '—'}</div>
      <div className="text-xs font-medium text-gray-500 mt-0.5">{label}</div>
      {sub && <div className="text-xs text-gray-400 mt-0.5">{sub}</div>}
    </motion.div>
  )
}

export default function AdminPage() {
  const [stats, setStats]     = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/admin/stats')
      .then(r => setStats(r.data))
      .catch(() => toast.error('Could not load admin stats.'))
      .finally(() => setLoading(false))
  }, [])

  const statCards = stats ? [
    { icon: Users,    label: 'Total patients',  value: stats.totalPatients,     color: 'bg-blue-50 text-blue-600',    delay: 0 },
    { icon: Calendar, label: 'Appointments',    value: stats.totalAppointments, color: 'bg-violet-50 text-violet-600', delay: 0.05 },
    { icon: CheckCircle, label: 'Confirmed',   value: stats.confirmedCount,     color: 'bg-emerald-50 text-emerald-600', delay: 0.1 },
    { icon: AlertTriangle, label: 'Emergencies', value: stats.emergencyCount,  color: 'bg-red-50 text-red-500',       delay: 0.15 },
  ] : [
    { icon: Users,    label: 'Total patients',  value: null, color: 'bg-blue-50 text-blue-600',    delay: 0 },
    { icon: Calendar, label: 'Appointments',    value: null, color: 'bg-violet-50 text-violet-600', delay: 0.05 },
    { icon: CheckCircle, label: 'Confirmed',   value: null,  color: 'bg-emerald-50 text-emerald-600', delay: 0.1 },
    { icon: AlertTriangle, label: 'Emergencies', value: null, color: 'bg-red-50 text-red-500',    delay: 0.15 },
  ]

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Admin Analytics</h1>
          <p className="text-sm text-gray-500 mt-0.5">System overview — ADMIN role only</p>
        </div>
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-100 rounded-xl px-3 py-2">
          <LiveDot color="emerald" />
          <span className="text-xs font-semibold text-emerald-700">System operational</span>
        </div>
      </motion.div>

      {/* Stat cards */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <div key={i} className="skeleton h-32 rounded-2xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {statCards.map(s => <StatCard key={s.label} {...s} />)}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly appointments */}
        <div className="card p-5 lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-blue-600" />
            <h2 className="section-title">Weekly appointments</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={MOCK_WEEKLY} barSize={24}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)', fontSize: '12px' }} />
              <Bar dataKey="appointments" fill="#2563eb" radius={[6, 6, 0, 0]} name="Booked" />
              <Bar dataKey="cancelled" fill="#fca5a5" radius={[6, 6, 0, 0]} name="Cancelled" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Urgency distribution */}
        <div className="card p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-violet-600" />
            <h2 className="section-title">By urgency</h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={MOCK_URGENCY} cx="50%" cy="50%" innerRadius={50} outerRadius={75}
                paddingAngle={3} dataKey="value">
                {MOCK_URGENCY.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', fontSize: '12px' }} />
              <Legend iconSize={8} iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Trend area chart */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <TrendingUp className="w-4 h-4 text-emerald-600" />
          <h2 className="section-title">Daily volume trend</h2>
        </div>
        <ResponsiveContainer width="100%" height={160}>
          <AreaChart data={MOCK_WEEKLY}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#2563eb" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', fontSize: '12px' }} />
            <Area type="monotone" dataKey="appointments" stroke="#2563eb" strokeWidth={2} fill="url(#areaGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Architecture overview */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-4">
          <Server className="w-4 h-4 text-gray-600" />
          <h2 className="section-title">System architecture</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {ARCH_ITEMS.map(item => (
            <div key={item.label} className="flex items-start gap-3 p-3.5 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${item.color}`}>
                <item.icon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-semibold text-gray-700">{item.label}</div>
                <div className="text-xs text-gray-400 font-mono mt-0.5">{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
