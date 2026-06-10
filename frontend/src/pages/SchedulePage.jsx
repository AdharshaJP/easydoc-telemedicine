import { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { getDoctorProfile, getDoctorWeekSlots, updateSlotStatus, updateDoctorAvailability } from '../api/client'
import { useWebSocket } from '../hooks/useWebSocket'
import {
  Calendar, ChevronLeft, ChevronRight, ToggleLeft, ToggleRight,
  AlertTriangle, CheckCircle, Clock, XCircle, Slash,
  Save, Settings, Users, Wifi, Loader2
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Constants ─────────────────────────────────────────────────────────────────

const SLOT_CFG = {
  AVAILABLE: { label: 'Available',  color: 'bg-emerald-100 text-emerald-700 border-emerald-300', dot: 'bg-emerald-500', icon: CheckCircle },
  BOOKED:    { label: 'Booked',     color: 'bg-blue-100 text-blue-700 border-blue-300',          dot: 'bg-blue-500',   icon: Users },
  RESERVED:  { label: 'Reserved',   color: 'bg-violet-100 text-violet-700 border-violet-300',    dot: 'bg-violet-500', icon: Clock },
  BLOCKED:   { label: 'Break',      color: 'bg-gray-100 text-gray-500 border-gray-300',          dot: 'bg-gray-400',   icon: XCircle },
}

const TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
]

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function getMonday(baseDate) {
  const d   = new Date(baseDate)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(0, 0, 0, 0)
  return d
}

function getWeekDates(monday) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return d
  })
}

function dateToIso(d) {
  return d.toISOString().slice(0, 10)
}

function toLocalTime(iso) {
  const d = new Date(iso)
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

// Build a lookup: { "YYYY-MM-DD HH:MM" → slot }
function buildLookup(slots) {
  const map = {}
  for (const s of slots) {
    const d   = new Date(s.startTime)
    const key = `${dateToIso(d)} ${toLocalTime(s.startTime)}`
    map[key] = s
  }
  return map
}

// ── Slot Cell ─────────────────────────────────────────────────────────────────

function SlotCell({ slot, onClick }) {
  if (!slot) {
    return <div className="w-full px-2 py-1.5 rounded-lg border border-gray-50 bg-gray-50 text-xs text-gray-200 select-none">—</div>
  }
  const cfg = SLOT_CFG[slot.status] ?? SLOT_CFG.AVAILABLE
  const Icon = cfg.icon
  const editable = slot.status === 'AVAILABLE' || slot.status === 'BLOCKED'

  return (
    <motion.button
      whileHover={editable ? { scale: 1.04 } : {}}
      whileTap={editable ? { scale: 0.97 } : {}}
      onClick={editable ? onClick : undefined}
      className={`w-full px-2 py-1.5 rounded-lg border text-xs font-medium transition-all text-left flex items-center gap-1.5
        ${cfg.color} ${editable ? 'cursor-pointer hover:opacity-90' : 'cursor-default opacity-75'}`}>
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      <span className="truncate">{cfg.label}</span>
    </motion.button>
  )
}

// ── Slot Edit Modal ───────────────────────────────────────────────────────────

function SlotEditModal({ slot, dayLabel, onSave, onClose, saving }) {
  const [newStatus, setNewStatus] = useState(slot.status)
  if (!slot) return null

  const options = [
    { value: 'AVAILABLE', ...SLOT_CFG.AVAILABLE },
    { value: 'BLOCKED',   ...SLOT_CFG.BLOCKED },
  ]

  return (
    <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <motion.div className="relative bg-white rounded-2xl shadow-2xl w-80 z-10 overflow-hidden"
        initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
        <div className="p-5 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">Edit slot</h3>
          <p className="text-xs text-gray-500 mt-0.5">{dayLabel} · {toLocalTime(slot.startTime)}</p>
        </div>
        <div className="p-5 space-y-2">
          {options.map(opt => {
            const Icon = opt.icon
            return (
              <label key={opt.value} className={`flex items-center gap-3 p-3 border-2 rounded-xl cursor-pointer transition-all ${
                newStatus === opt.value ? opt.color : 'border-gray-200 bg-white text-gray-600'
              }`}>
                <input type="radio" name="slotStatus" value={opt.value} checked={newStatus === opt.value}
                  onChange={() => setNewStatus(opt.value)} className="sr-only" />
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span className="text-sm font-medium">{opt.label}</span>
                {newStatus === opt.value && <CheckCircle className="w-4 h-4 ml-auto" />}
              </label>
            )
          })}
        </div>
        <div className="p-4 border-t border-gray-100 flex gap-2">
          <button onClick={() => onSave(slot.id, newStatus)} disabled={saving || newStatus === slot.status}
            className="flex-1 btn-primary flex items-center justify-center gap-1.5 disabled:opacity-50">
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save
          </button>
          <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function SchedulePage() {
  const [profile,     setProfile]     = useState(null)
  const [slots,       setSlots]       = useState([])
  const [loading,     setLoading]     = useState(true)
  const [saving,      setSaving]      = useState(false)
  const [weekOffset,  setWeekOffset]  = useState(0)
  const [editSlot,    setEditSlot]    = useState(null)
  const [editDayLabel, setEditDay]    = useState('')
  const [paused,      setPaused]      = useState(false)

  const slotsRef = useRef(slots)
  useEffect(() => { slotsRef.current = slots }, [slots])

  // ── Load profile ──────────────────────────────────────────────────────────
  useEffect(() => {
    getDoctorProfile()
      .then(r => {
        setProfile(r.data)
        setPaused(!r.data.available)
      })
      .catch(() => toast.error('Could not load your profile.'))
  }, [])

  // ── Compute week dates ────────────────────────────────────────────────────
  const today     = new Date()
  const monday    = getMonday(new Date(today.getTime() + weekOffset * 7 * 86400000))
  const weekDates = getWeekDates(monday)

  // ── Load slots for week ───────────────────────────────────────────────────
  const loadWeek = useCallback(() => {
    if (!profile) return
    setLoading(true)
    getDoctorWeekSlots(dateToIso(monday))
      .then(r => setSlots(r.data))
      .catch(() => toast.error('Could not load schedule.'))
      .finally(() => setLoading(false))
  }, [profile, monday.toISOString()]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { loadWeek() }, [loadWeek])

  // ── WebSocket: patient bookings + doctor slot changes ────────────────────
  useWebSocket(
    profile ? [`/topic/slots/${profile.id}`] : [],
    (msg) => {
      if (msg.slotId) {
        setSlots(prev => prev.map(s =>
          s.id === msg.slotId ? { ...s, status: msg.status } : s
        ))
      }
      if (msg.doctorId !== undefined && msg.available !== undefined) {
        setPaused(!msg.available)
      }
    },
    !!profile
  )

  // ── Slot lookup for grid rendering ────────────────────────────────────────
  const lookup = buildLookup(slots)

  // ── Actions ───────────────────────────────────────────────────────────────
  const handleSave = async (slotId, newStatus) => {
    setSaving(true)
    try {
      const res = await updateSlotStatus(slotId, newStatus)
      setSlots(prev => prev.map(s => s.id === slotId ? { ...s, status: res.data.status } : s))
      toast.success('Slot updated')
      setEditSlot(null)
    } catch (err) {
      toast.error(err.response?.data?.error ?? 'Could not update slot.')
    } finally {
      setSaving(false)
    }
  }

  const handleMarkDayLeave = async (dayDate) => {
    const dayIso = dateToIso(dayDate)
    const toBlock = slots.filter(s =>
      s.startTime.startsWith(dayIso) && (s.status === 'AVAILABLE')
    )
    if (!toBlock.length) { toast('No available slots to block.'); return }
    try {
      await Promise.all(toBlock.map(s => updateSlotStatus(s.id, 'BLOCKED')))
      setSlots(prev => prev.map(s =>
        toBlock.some(b => b.id === s.id) ? { ...s, status: 'BLOCKED' } : s
      ))
      toast.success('Day marked as break')
    } catch {
      toast.error('Some slots could not be updated.')
    }
  }

  const handleMakeDayAvail = async (dayDate) => {
    const dayIso = dateToIso(dayDate)
    const toOpen = slots.filter(s =>
      s.startTime.startsWith(dayIso) && s.status === 'BLOCKED'
    )
    if (!toOpen.length) { toast('No blocked slots to open.'); return }
    try {
      await Promise.all(toOpen.map(s => updateSlotStatus(s.id, 'AVAILABLE')))
      setSlots(prev => prev.map(s =>
        toOpen.some(o => o.id === s.id) ? { ...s, status: 'AVAILABLE' } : s
      ))
      toast.success('Day opened')
    } catch {
      toast.error('Some slots could not be updated.')
    }
  }

  const handleTogglePause = async () => {
    const newPaused = !paused
    try {
      await updateDoctorAvailability(!newPaused)
      setPaused(newPaused)
      toast(newPaused ? 'You are now paused — no new bookings will be accepted.' : 'You are now accepting bookings.')
    } catch {
      toast.error('Could not update availability.')
    }
  }

  // ── Stats ─────────────────────────────────────────────────────────────────
  const counts = {
    AVAILABLE: slots.filter(s => s.status === 'AVAILABLE').length,
    BOOKED:    slots.filter(s => s.status === 'BOOKED').length,
    RESERVED:  slots.filter(s => s.status === 'RESERVED').length,
    BLOCKED:   slots.filter(s => s.status === 'BLOCKED').length,
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Schedule Management</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {profile
              ? `Dr. ${profile.user?.fullName ?? ''} · ${profile.specialty}`
              : 'Loading your schedule…'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-xs text-emerald-600 font-medium bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
            <Wifi className="w-3 h-3" /> Live
          </div>
          <button onClick={handleTogglePause}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border-2 transition-all ${
              paused ? 'border-amber-400 bg-amber-50 text-amber-700' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
            }`}>
            {paused ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
            {paused ? 'Paused' : 'Accepting'}
          </button>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Available', key: 'AVAILABLE', color: 'text-emerald-600 bg-emerald-50', icon: CheckCircle },
          { label: 'Booked',    key: 'BOOKED',    color: 'text-blue-600 bg-blue-50',       icon: Users },
          { label: 'Reserved',  key: 'RESERVED',  color: 'text-violet-600 bg-violet-50',   icon: Clock },
          { label: 'Breaks',    key: 'BLOCKED',   color: 'text-gray-600 bg-gray-100',      icon: XCircle },
        ].map((s, i) => (
          <motion.div key={s.key} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }} className="card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${s.color}`}>
              <s.icon className="w-5 h-5" />
            </div>
            <div>
              <div className="text-2xl font-bold text-gray-900">{counts[s.key]}</div>
              <div className="text-xs text-gray-500">{s.label}</div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Week navigator */}
      <div className="card p-4 flex flex-col sm:flex-row gap-4 sm:items-center">
        <div className="flex items-center gap-3">
          <button onClick={() => setWeekOffset(o => o - 1)}
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-sm font-semibold text-gray-800 min-w-[160px] text-center">
            {weekDates[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            {' — '}
            {weekDates[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </div>
          <button onClick={() => setWeekOffset(o => o + 1)}
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
          <button onClick={() => setWeekOffset(0)}
            className="text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1 hover:bg-blue-50 rounded-lg">
            Today
          </button>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-3 flex-wrap">
          {Object.entries(SLOT_CFG).map(([k, v]) => (
            <div key={k} className="flex items-center gap-1">
              <span className={`w-2 h-2 rounded-full ${v.dot}`} />
              <span className="text-xs text-gray-400">{v.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Calendar grid */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-24 gap-3 text-gray-400">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading schedule…</span>
          </div>
        ) : (
          <>
            {/* Day headers */}
            <div className="grid grid-cols-8 border-b border-gray-100">
              <div className="p-3 text-xs text-gray-400 font-medium">Time</div>
              {DAYS.map((d, i) => {
                const date     = weekDates[i]
                const dayIso   = dateToIso(date)
                const isToday  = date.toDateString() === new Date().toDateString()
                const daySlots = slots.filter(s => s.startTime.startsWith(dayIso))
                const allBlocked  = daySlots.length > 0 && daySlots.every(s => s.status === 'BLOCKED' || s.status === 'BOOKED' || s.status === 'RESERVED')
                const hasBlocked  = daySlots.some(s => s.status === 'BLOCKED')
                return (
                  <div key={d} className={`p-3 text-center border-l border-gray-100 ${isToday ? 'bg-blue-50' : ''}`}>
                    <div className={`text-xs font-bold ${isToday ? 'text-blue-600' : 'text-gray-600'}`}>{d}</div>
                    <div className={`text-sm font-bold mt-0.5 ${isToday ? 'text-blue-700' : 'text-gray-900'}`}>
                      {date.getDate()}
                    </div>
                    <div className="flex gap-1 mt-1 justify-center">
                      {!allBlocked && (
                        <button onClick={() => handleMarkDayLeave(date)}
                          className="text-xs text-red-500 hover:text-red-700 px-1 hover:bg-red-50 rounded transition-colors">
                          Break
                        </button>
                      )}
                      {hasBlocked && (
                        <button onClick={() => handleMakeDayAvail(date)}
                          className="text-xs text-emerald-600 hover:text-emerald-800 px-1 hover:bg-emerald-50 rounded transition-colors">
                          Open
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Time rows */}
            <div className="overflow-y-auto max-h-[500px]">
              {TIME_SLOTS.map(time => (
                <div key={time} className="grid grid-cols-8 border-b border-gray-50 hover:bg-gray-50/50 transition-colors">
                  <div className="p-2 text-xs text-gray-400 font-mono flex items-center">{time}</div>
                  {weekDates.map((date, dayIdx) => {
                    const key  = `${dateToIso(date)} ${time}`
                    const slot = lookup[key]
                    return (
                      <div key={dayIdx} className="p-1.5 border-l border-gray-50">
                        <SlotCell
                          slot={slot}
                          onClick={() => {
                            setEditSlot(slot)
                            setEditDay(`${DAYS[dayIdx]} ${date.getDate()}`)
                          }}
                        />
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Edit modal */}
      <AnimatePresence>
        {editSlot && (
          <SlotEditModal
            slot={editSlot}
            dayLabel={editDayLabel}
            onSave={handleSave}
            onClose={() => setEditSlot(null)}
            saving={saving}
          />
        )}
      </AnimatePresence>

      {/* Help */}
      <div className="flex items-start gap-2 p-4 bg-blue-50 border border-blue-100 rounded-xl">
        <Settings className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-blue-600">
          Click <strong>Available</strong> or <strong>Break</strong> slots to toggle them.
          Changes are saved to the server instantly and patients see updated availability in real time.
          <strong> Booked</strong> and <strong>Reserved</strong> slots cannot be edited.
        </p>
      </div>
    </div>
  )
}
