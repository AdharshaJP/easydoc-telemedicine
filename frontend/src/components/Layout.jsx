import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useEffect, useState } from 'react'
import { getUnreadCount } from '../api/client'
import { motion, AnimatePresence } from 'framer-motion'
import ProfilePanel from './ProfilePanel'
import {
  LayoutDashboard, CalendarPlus, Users, Bell, Brain,
  Stethoscope, BarChart3, Settings, LogOut, ChevronRight,
  Activity, Search, Menu, X, Shield, Calendar, Pill,
  AlertTriangle
} from 'lucide-react'

const NAV_PATIENT = [
  { to: '/dashboard',     icon: LayoutDashboard, label: 'Dashboard'        },
  { to: '/book',          icon: CalendarPlus,    label: 'Book Appointment' },
  { to: '/queue',         icon: Users,           label: 'Live Queue'       },
  { to: '/notifications', icon: Bell,            label: 'Notifications', badge: true },
  { to: '/ai',            icon: Brain,           label: 'AI Assistant'    },
  { to: '/doctors',       icon: Stethoscope,     label: 'Doctors'         },
  { to: '/prescriptions', icon: Pill,            label: 'Prescriptions'   },
  { to: '/settings',      icon: Settings,        label: 'Settings'        },
]
const NAV_DOCTOR = [
  { to: '/doctor',        icon: LayoutDashboard, label: 'My Schedule'     },
  { to: '/schedule',      icon: Calendar,        label: 'Manage Schedule' },
  { to: '/prescriptions', icon: Pill,            label: 'Prescriptions'   },
  { to: '/notifications', icon: Bell,            label: 'Notifications', badge: true },
  { to: '/settings',      icon: Settings,        label: 'Settings'        },
]
const NAV_ADMIN = [
  { to: '/dashboard',     icon: LayoutDashboard, label: 'Overview'        },
  { to: '/admin',         icon: BarChart3,       label: 'Analytics'       },
  { to: '/queue',         icon: Users,           label: 'Live Queue'      },
  { to: '/doctors',       icon: Stethoscope,     label: 'Doctors'         },
  { to: '/settings',      icon: Settings,        label: 'Settings'        },
]

export function Avatar({ name, size = 'sm' }) {
  const initials = name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?'
  const gradients = ['from-blue-500 to-cyan-400', 'from-violet-500 to-purple-400', 'from-emerald-500 to-teal-400', 'from-orange-500 to-amber-400']
  const g = gradients[(name?.charCodeAt(0) ?? 0) % gradients.length]
  const sizes = { xs: 'w-7 h-7 text-xs', sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-12 h-12 text-base' }
  return (
    <div className={`${sizes[size]} rounded-full bg-gradient-to-br ${g} flex items-center justify-center text-white font-bold flex-shrink-0`}>
      {initials}
    </div>
  )
}

export function LiveDot({ color = 'emerald' }) {
  return (
    <span className="relative flex h-2 w-2">
      <span className={`animate-ping absolute inline-flex h-full w-full rounded-full bg-${color}-400 opacity-75`} />
      <span className={`relative inline-flex rounded-full h-2 w-2 bg-${color}-500`} />
    </span>
  )
}

export default function Layout() {
  const { user, logout, isDoctor, isAdmin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [unread, setUnread]         = useState(0)
  const [sidebarOpen, setSidebar]   = useState(true)
  const [search, setSearch]         = useState('')
  const [profileOpen, setProfile]   = useState(false)

  useEffect(() => {
    const fetch = () => getUnreadCount().then(r => setUnread(r.data.count ?? 0)).catch(() => {})
    fetch()
    const t = setInterval(fetch, 30000)
    return () => clearInterval(t)
  }, [])

  const nav = isAdmin ? NAV_ADMIN : isDoctor ? NAV_DOCTOR : NAV_PATIENT
  const handleLogout = () => { logout(); navigate('/login') }

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <motion.aside
        animate={{ width: sidebarOpen ? 240 : 68 }}
        transition={{ duration: 0.25, ease: 'easeInOut' }}
        className="flex flex-col bg-white border-r border-gray-100 shadow-sm z-20 flex-shrink-0"
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-4 border-b border-gray-100 gap-3">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-xl flex items-center justify-center flex-shrink-0 shadow-glow-blue">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <AnimatePresence>
            {sidebarOpen && (
              <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="font-bold text-gray-900 text-base whitespace-nowrap">
                EasyDoc
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-4 px-2 space-y-0.5 overflow-y-auto scrollbar-hide">
          {nav.map(item => {
            const active = location.pathname === item.to
            return (
              <Link key={item.to} to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 group relative
                  ${active ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'}`}>
                <item.icon className={`w-5 h-5 flex-shrink-0 ${active ? 'text-blue-600' : 'text-gray-400 group-hover:text-gray-600'}`} />
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="whitespace-nowrap flex-1">
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                {item.badge && unread > 0 && sidebarOpen && (
                  <span className="bg-red-500 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center font-bold">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
                {item.badge && unread > 0 && !sidebarOpen && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full" />
                )}
                {active && (
                  <motion.div layoutId="activeNav"
                    className="absolute inset-0 bg-blue-50 rounded-xl -z-10"
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} />
                )}
              </Link>
            )
          })}
        </nav>

        {/* Bottom */}
        <div className="p-2 border-t border-gray-100">
          {/* Clickable avatar to open profile */}
          <button onClick={() => setProfile(true)}
            className={`flex items-center gap-3 px-2 py-2 rounded-xl mb-1 w-full hover:bg-gray-50 transition-colors ${sidebarOpen ? '' : 'justify-center'}`}>
            <div className="relative flex-shrink-0">
              <Avatar name={user?.fullName} size="sm" />
              <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white" />
            </div>
            <AnimatePresence>
              {sidebarOpen && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-w-0 text-left">
                  <p className="text-xs font-semibold text-gray-900 truncate">{user?.fullName}</p>
                  <p className="text-xs text-gray-400 truncate">{user?.role}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </button>
          <button onClick={handleLogout}
            className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 transition-all w-full ${!sidebarOpen ? 'justify-center' : ''}`}>
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <AnimatePresence>
              {sidebarOpen && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>Sign out</motion.span>}
            </AnimatePresence>
          </button>
        </div>
      </motion.aside>

      {/* Main */}
      <div className="flex flex-col flex-1 min-w-0">
        {/* Topbar */}
        <header className="h-16 bg-white border-b border-gray-100 flex items-center px-5 gap-4 flex-shrink-0 z-10">
          <button onClick={() => setSidebar(s => !s)}
            className="p-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search doctors, appointments…"
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all" />
          </div>

          <div className="flex-1" />

          {/* Live status */}
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 rounded-full border border-emerald-100">
            <LiveDot color="emerald" />
            <span className="text-xs font-semibold text-emerald-700">System Live</span>
          </div>

          {/* Notification bell */}
          <Link to="/notifications" className="relative p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors">
            <Bell className="w-5 h-5" />
            {unread > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Link>

          {/* Role badge */}
          <span className={`badge text-xs ${
            isAdmin ? 'bg-purple-100 text-purple-700' :
            isDoctor ? 'bg-cyan-100 text-cyan-700' : 'bg-blue-100 text-blue-700'
          }`}>
            {isAdmin ? <Shield className="w-3 h-3" /> : <Activity className="w-3 h-3" />}
            {user?.role}
          </span>

          {/* Clickable avatar → profile panel */}
          <button onClick={() => setProfile(true)} className="relative group">
            <Avatar name={user?.fullName} size="sm" />
            <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white" />
          </button>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto p-6">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Profile panel (global) */}
      <ProfilePanel open={profileOpen} onClose={() => setProfile(false)} />
    </div>
  )
}
