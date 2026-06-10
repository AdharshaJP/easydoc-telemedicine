import { useEffect, useRef, useState, useCallback } from 'react'
import {
  getDoctors, getDoctorSlots, bookAppointment,
  reserveSlot, releaseSlot, getMyReservation
} from '../api/client'
import { useWebSocket } from '../hooks/useWebSocket'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar } from '../components/Layout'
import {
  Search, Calendar, Clock, AlertTriangle, CheckCircle,
  ChevronRight, Stethoscope, Lock, Wifi, ArrowLeft, Star,
  Timer, ShieldCheck
} from 'lucide-react'
import toast from 'react-hot-toast'

const RESERVATION_TTL = 90 // seconds (1.5 minutes)

const URGENCY_OPTIONS = [
  { value: 'EMERGENCY', label: 'Emergency', desc: 'Immediate attention needed',
    color: 'border-red-400 bg-red-50', activeText: 'text-red-700', icon: AlertTriangle, iconColor: 'text-red-500' },
  { value: 'NORMAL',    label: 'Normal',    desc: 'Scheduled consultation',
    color: 'border-amber-400 bg-amber-50', activeText: 'text-amber-700', icon: Clock, iconColor: 'text-amber-500' },
  { value: 'ROUTINE',   label: 'Routine',   desc: 'Preventive / follow-up',
    color: 'border-emerald-400 bg-emerald-50', activeText: 'text-emerald-700', icon: CheckCircle, iconColor: 'text-emerald-500' },
]

const STEPS = ['Choose doctor', 'Select slot', 'Confirm']

function CountdownRing({ seconds }) {
  const pct    = Math.max(0, seconds / RESERVATION_TTL)
  const r      = 20
  const circ   = 2 * Math.PI * r
  const offset = circ * (1 - pct)
  const mins   = Math.floor(seconds / 60)
  const secs   = seconds % 60
  const color  = seconds < 20 ? '#ef4444' : seconds < 45 ? '#f59e0b' : '#3b82f6'

  return (
    <div className="flex items-center gap-3">
      <div className="relative w-14 h-14 flex-shrink-0">
        <svg className="w-14 h-14 -rotate-90" viewBox="0 0 48 48">
          <circle cx="24" cy="24" r={r} fill="none" stroke="#e5e7eb" strokeWidth="4" />
          <circle cx="24" cy="24" r={r} fill="none"
            stroke={color} strokeWidth="4"
            strokeDasharray={circ} strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.5s' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xs font-bold" style={{ color }}>
            {mins}:{String(secs).padStart(2, '0')}
          </span>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold" style={{ color }}>
          {seconds < 20 ? 'Expiring soon!' : 'Slot reserved'}
        </p>
        <p className="text-xs text-gray-400">Confirm before it expires</p>
      </div>
    </div>
  )
}

export default function BookingPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [step, setStep]           = useState(0)
  const [doctors, setDoctors]     = useState([])
  const [slots, setSlots]         = useState([])
  const [doctorSearch, setSearch] = useState('')
  const [form, setForm]           = useState({ doctorId: '', slotId: '', urgency: 'NORMAL', notes: '' })
  const [date, setDate]           = useState(new Date().toISOString().slice(0, 10))
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [submitting, setSubmitting]     = useState(false)
  const [reserving, setReserving]       = useState(false)

  // reservation = { slotId: number, expiresAt: number (ms epoch) }
  const [reservation, setReservation] = useState(null)
  const [countdown, setCountdown]     = useState(null)

  // Refs that are always current — used in cleanup and WS callbacks
  const reservationRef    = useRef(null)
  const justConfirmedRef  = useRef(false) // prevents WS BOOKED from falsely clearing state
  const reservingRef      = useRef(false) // guards against rapid double-clicks before re-render

  useEffect(() => { reservationRef.current = reservation }, [reservation])

  // ── Release lock when navigating away ──────────────────────────────────────
  useEffect(() => {
    return () => {
      const res = reservationRef.current
      if (res && !justConfirmedRef.current) {
        releaseSlot(res.slotId).catch(() => {})
      }
    }
  }, [])

  // ── Countdown timer ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!reservation) { setCountdown(null); return }
    let fired = false
    const tick = () => {
      const secs = Math.max(0, Math.round((reservation.expiresAt - Date.now()) / 1000))
      setCountdown(secs)
      if (secs === 0 && !fired) {
        fired = true
        const expiredSlotId = reservation.slotId
        setReservation(null)
        setForm(f => ({ ...f, slotId: '' }))
        // Immediately free the slot locally so it no longer shows "Held"
        setSlots(prev => prev.map(s =>
          s.id === expiredSlotId ? { ...s, status: 'AVAILABLE', expiresAtMs: null } : s
        ))
        if (step >= 1) setStep(1)
        toast.error('Your reservation expired — please select another slot.')
        // Explicitly release on the backend so all other users see the slot freed
        // immediately (Redis keyspace notifications are not reliable on managed hosts)
        releaseSlot(expiredSlotId).catch(() => {})
      }
    }
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [reservation]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Load doctors ────────────────────────────────────────────────────────────
  useEffect(() => {
    getDoctors().then(r => setDoctors(r.data)).catch(() => toast.error('Could not load doctors.'))
  }, [])

  // ── Pre-select doctor from ?doctorId= (AI recommendation deep-link) ─────────
  useEffect(() => {
    const preselected = searchParams.get('doctorId')
    if (preselected) {
      setForm(f => ({ ...f, doctorId: preselected }))
      setStep(1)
    }
  }, [searchParams])

  // ── Restore existing reservation on mount (survives page refresh) ───────────
  useEffect(() => {
    getMyReservation()
      .then(r => {
        const { slotId, expiresAt } = r.data
        if (!slotId) return // no active reservation
        setReservation({ slotId, expiresAt })
        setForm(f => ({ ...f, slotId: String(slotId) }))
        toast('Restored your active reservation.', { icon: '🔒', duration: 3000 })
      })
      .catch(() => {})
  }, [])

  // ── Load slots whenever doctor or date changes ──────────────────────────────
  const loadSlots = useCallback((doctorId, d) => {
    if (!doctorId || !d) return
    setLoadingSlots(true)
    setSlots([])
    getDoctorSlots(doctorId, d)
      .then(r => setSlots(r.data))
      .catch(() => toast.error('Could not load slots.'))
      .finally(() => setLoadingSlots(false))
  }, [])

  useEffect(() => { loadSlots(form.doctorId, date) }, [form.doctorId, date, loadSlots])

  // ── WebSocket: live updates from other patients ─────────────────────────────
  // Callback is stable via callbackRef inside useWebSocket — always reads latest state
  useWebSocket(
    form.doctorId ? [`/topic/slots/${form.doctorId}`] : [],
    (msg) => {
      // Update local slot list
      setSlots(prev => prev.map(s =>
        s.id === msg.slotId
          ? { ...s, status: msg.status, expiresAtMs: msg.expiresAt ?? null }
          : s
      ))

      // Another patient booked our reserved slot (race condition)
      if (msg.status === 'BOOKED' && !justConfirmedRef.current) {
        setReservation(res => {
          if (res?.slotId === msg.slotId) {
            toast.error('Your slot was just taken — please choose another.')
            setForm(f => ({ ...f, slotId: '' }))
            setStep(1)
            return null
          }
          return res
        })
      }

      // Our reserved slot was released back (TTL expired server-side)
      if (msg.status === 'AVAILABLE') {
        setReservation(res => {
          if (res?.slotId === msg.slotId) {
            toast.error('Your reservation expired.')
            setForm(f => ({ ...f, slotId: '' }))
            return null
          }
          return res
        })
      }
    },
    !!form.doctorId
  )

  // ── Derived data ────────────────────────────────────────────────────────────
  const selectedDoctor = doctors.find(d => String(d.id) === String(form.doctorId))
  const selectedSlot   = slots.find(s => String(s.id) === String(form.slotId))
  const filteredDoctors = doctors.filter(d =>
    (d.user?.fullName ?? d.fullName ?? '').toLowerCase().includes(doctorSearch.toLowerCase()) ||
    (d.specialty ?? '').toLowerCase().includes(doctorSearch.toLowerCase())
  )

  // ── Slot click handler ──────────────────────────────────────────────────────
  const handleSlotClick = async (slot) => {
    const isMySlot = reservation?.slotId === slot.id

    // Already holding this slot (e.g. after page refresh) → go straight to confirmation
    if (isMySlot) {
      setStep(2)
      return
    }

    // Only allow clicking AVAILABLE slots
    if (slot.status !== 'AVAILABLE') return

    // Ref guard prevents two in-flight reserve calls (rapid double-click before re-render)
    if (reservingRef.current) return
    reservingRef.current = true
    setReserving(true)

    // Optimistically claim the slot so the WS broadcast (which arrives before the API
    // response) doesn't briefly show the slot as "Held by another patient" to this user.
    const prevReservation = reservation
    setReservation({ slotId: slot.id, expiresAt: Date.now() + RESERVATION_TTL * 1000 })
    setForm(f => ({ ...f, slotId: String(slot.id) }))

    // If switching from another slot, immediately free it in the UI.
    if (prevReservation?.slotId && prevReservation.slotId !== slot.id) {
      setSlots(prev => prev.map(s =>
        s.id === prevReservation.slotId ? { ...s, status: 'AVAILABLE', expiresAtMs: null } : s
      ))
    }

    try {
      const res = await reserveSlot(slot.id)
      // Update with the real server-issued expiry time and advance immediately
      setReservation({ slotId: slot.id, expiresAt: res.data.expiresAt })
      setSlots(prev => prev.map(s =>
        s.id === slot.id ? { ...s, status: 'RESERVED', expiresAtMs: res.data.expiresAt } : s
      ))
      setStep(2)
    } catch (err) {
      // Revert optimistic update on failure
      setReservation(prevReservation ?? null)
      setForm(f => ({ ...f, slotId: prevReservation ? String(prevReservation.slotId) : '' }))
      if (prevReservation?.slotId && prevReservation.slotId !== slot.id) {
        setSlots(prev => prev.map(s =>
          s.id === prevReservation.slotId ? { ...s, status: 'RESERVED' } : s
        ))
      }
      toast.error(err.response?.data?.error ?? 'Could not reserve slot — it may have just been taken.')
      loadSlots(form.doctorId, date)
    } finally {
      reservingRef.current = false
      setReserving(false)
    }
  }

  // ── Release handler ─────────────────────────────────────────────────────────
  const handleRelease = async () => {
    if (!reservation) return
    try { await releaseSlot(reservation.slotId) } catch {}
    setSlots(prev => prev.map(s =>
      s.id === reservation.slotId ? { ...s, status: 'AVAILABLE', expiresAtMs: null } : s
    ))
    setReservation(null)
    setForm(f => ({ ...f, slotId: '' }))
    toast('Reservation released.')
  }

  // ── Confirm booking ─────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!form.doctorId || !form.slotId) {
      toast.error('Select a doctor and a time slot.')
      return
    }
    setSubmitting(true)
    try {
      await bookAppointment({
        doctorId: Number(form.doctorId),
        slotId:   Number(form.slotId),
        urgency:  form.urgency,
        notes:    form.notes,
      })
      // Clear ref before navigation so the unmount cleanup doesn't release the (now booked) slot
      justConfirmedRef.current = true
      reservationRef.current   = null
      setReservation(null)
      toast.success('Appointment booked successfully!')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err.response?.data?.error ?? 'Booking failed — reservation may have expired.')
      setSubmitting(false)
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        {step > 0 && (
          <button
            onClick={() => {
              // Going back to doctor selection: release the held slot so it frees up immediately
              if (step === 1 && reservation) handleRelease()
              setStep(s => s - 1)
            }}
            className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Book appointment</h1>
          <p className="text-sm text-gray-500">Step {step + 1} of 3 — {STEPS[step]}</p>
        </div>
      </div>

      {/* Progress */}
      <div className="flex items-center gap-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2 flex-1">
            <div className={`flex items-center gap-2 text-xs font-medium ${i <= step ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                i < step ? 'bg-blue-600 text-white' : i === step ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'
              }`}>
                {i < step ? <CheckCircle className="w-3 h-3" /> : i + 1}
              </div>
              <span className="hidden sm:inline">{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-px mx-2 ${i < step ? 'bg-blue-400' : 'bg-gray-200'}`} />
            )}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">

        {/* ── Step 0: Choose doctor ─────────────────────────────────────────── */}
        {step === 0 && (
          <motion.div key="s0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <div className="card p-5">
              <div className="relative mb-4">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input value={doctorSearch} onChange={e => setSearch(e.target.value)}
                  className="input pl-10" placeholder="Search by name or specialty…" />
              </div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {filteredDoctors.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-400">No doctors found</div>
                ) : filteredDoctors.map(d => {
                  const name   = d.user?.fullName ?? d.fullName ?? 'Unknown'
                  const active = String(d.id) === String(form.doctorId)
                  return (
                    <button key={d.id} type="button"
                      onClick={() => { setForm(f => ({ ...f, doctorId: String(d.id), slotId: '' })); setStep(1) }}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all ${
                        active ? 'border-blue-500 bg-blue-50' : 'border-gray-100 hover:border-blue-200 hover:bg-blue-50/30'
                      }`}>
                      <Avatar name={name} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-gray-900">Dr. {name}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{d.specialty}</div>
                        <div className="flex items-center gap-1 mt-1">
                          {[1,2,3,4,5].map(s => (
                            <Star key={s} className={`w-3 h-3 ${s <= 4 ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} />
                          ))}
                          <span className="text-xs text-gray-400 ml-1">4.8</span>
                        </div>
                      </div>
                      <ChevronRight className={`w-4 h-4 flex-shrink-0 ${active ? 'text-blue-500' : 'text-gray-300'}`} />
                    </button>
                  )
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ── Step 1: Select slot ───────────────────────────────────────────── */}
        {step === 1 && (
          <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="space-y-4">

            {selectedDoctor && (
              <div className="card p-4 flex items-center gap-3">
                <Avatar name={selectedDoctor.user?.fullName ?? selectedDoctor.fullName} size="md" />
                <div>
                  <div className="text-sm font-semibold text-gray-900">
                    Dr. {selectedDoctor.user?.fullName ?? selectedDoctor.fullName}
                  </div>
                  <div className="text-xs text-gray-500">{selectedDoctor.specialty}</div>
                </div>
              </div>
            )}

            {/* Countdown banner */}
            <AnimatePresence>
              {reservation && countdown !== null && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
                  className={`card p-4 flex items-center justify-between border-2 ${
                    countdown < 20 ? 'border-red-300 bg-red-50' :
                    countdown < 45 ? 'border-amber-300 bg-amber-50' : 'border-blue-200 bg-blue-50'
                  }`}>
                  <CountdownRing seconds={countdown} />
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-xs text-gray-500">Click your slot again to confirm</span>
                    <button onClick={handleRelease}
                      className="text-xs text-gray-400 hover:text-red-600 transition-colors">
                      Release
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="card p-5 space-y-4">
              <div>
                <label className="label">Select date</label>
                <input type="date" value={date} min={new Date().toISOString().slice(0, 10)}
                  onChange={e => setDate(e.target.value)} className="input max-w-xs" />
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="label mb-0">Available slots</label>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-600">
                    <Wifi className="w-3 h-3" /> Live updates
                  </div>
                </div>

                {loadingSlots ? (
                  <div className="grid grid-cols-4 gap-2">
                    {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="skeleton h-14 rounded-xl" />)}
                  </div>
                ) : slots.length === 0 ? (
                  <div className="text-center py-8 text-sm text-gray-400">
                    <Calendar className="w-8 h-8 text-gray-200 mx-auto mb-2" />
                    No slots for this date
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {slots.map(slot => {
                      const start       = new Date(slot.startTime)
                      const isMySlot    = reservation?.slotId === slot.id
                      const isAvail     = slot.status === 'AVAILABLE'
                      const isHeldOther = slot.status === 'RESERVED' && !isMySlot
                      const isBooked    = slot.status === 'BOOKED'
                      const isBlocked   = slot.status === 'BLOCKED'
                      const clickable   = (isAvail || isMySlot) && !reserving

                      return (
                        <button key={slot.id} type="button"
                          disabled={!clickable}
                          onClick={() => handleSlotClick(slot)}
                          className={`py-3 px-2 rounded-xl text-xs font-medium transition-all relative ${
                            isMySlot
                              ? 'bg-blue-600 text-white shadow-md ring-2 ring-blue-400 ring-offset-1'
                              : isAvail && !reserving
                              ? 'bg-white text-gray-700 border border-gray-200 hover:border-blue-400 hover:bg-blue-50'
                              : isHeldOther
                              ? 'bg-amber-50 text-amber-600 border border-amber-200 cursor-not-allowed'
                              : isBlocked
                              ? 'bg-red-50 text-red-300 border border-red-100 cursor-not-allowed'
                              : 'bg-gray-50 text-gray-300 border border-gray-100 cursor-not-allowed'
                          }`}>
                          <div className="font-semibold">
                            {start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                          <div className={`mt-0.5 ${
                            isMySlot    ? 'text-blue-200'  :
                            isHeldOther ? 'text-amber-500' :
                            isBlocked   ? 'text-red-300'   :
                            isBooked    ? 'text-gray-300'  : 'text-gray-400'
                          }`}>
                            {isMySlot ? 'Yours ✓' : isHeldOther ? 'Held' : isBlocked ? 'Break' : isBooked ? 'Booked' : 'Free'}
                          </div>
                          {isHeldOther && (
                            <span className="absolute top-1 right-1">
                              <Lock className="w-2.5 h-2.5 text-amber-400" />
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                )}

                <div className="flex items-center flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-gray-400">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-600 inline-block" /> Yours</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded border border-gray-200 inline-block" /> Free</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-50 border border-amber-200 inline-block" /> Held</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-gray-100 inline-block" /> Booked</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-50 border border-red-100 inline-block" /> Break</span>
                </div>
              </div>
            </div>

            <p className="text-xs text-center text-gray-400 flex items-center justify-center gap-1">
              <Timer className="w-3 h-3" /> Click a free slot — it will be reserved and you'll proceed instantly
            </p>
          </motion.div>
        )}

        {/* ── Step 2: Confirm ───────────────────────────────────────────────── */}
        {step === 2 && (
          <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="space-y-4">

            {reservation && countdown !== null && (
              <motion.div
                className={`card p-4 border-2 flex items-center justify-between ${
                  countdown < 20 ? 'border-red-300 bg-red-50' :
                  countdown < 45 ? 'border-amber-300 bg-amber-50' : 'border-blue-200 bg-blue-50'
                }`}
                animate={countdown < 20 ? { x: [0, -2, 2, -2, 0] } : {}}
                transition={{ repeat: countdown < 60 ? Infinity : 0, duration: 0.4 }}>
                <CountdownRing seconds={countdown} />
                <div className="text-xs text-gray-400 text-right">
                  Slot held exclusively for you.<br />Confirm before it expires.
                </div>
              </motion.div>
            )}

            <div className="card p-5 space-y-4">
              <h3 className="font-semibold text-gray-800">Booking summary</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Stethoscope className="w-4 h-4 text-gray-400 flex-shrink-0" />
                  <div>
                    <div className="text-xs text-gray-400">Doctor</div>
                    <div className="text-sm font-semibold text-gray-900">
                      Dr. {selectedDoctor?.user?.fullName ?? selectedDoctor?.fullName}
                    </div>
                  </div>
                </div>
                {selectedSlot && (
                  <div className="flex items-center gap-3">
                    <Clock className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    <div>
                      <div className="text-xs text-gray-400">Reserved slot</div>
                      <div className="text-sm font-semibold text-gray-900">
                        {new Date(selectedSlot.startTime).toLocaleDateString('en-US',
                          { weekday: 'long', month: 'long', day: 'numeric' })}
                        {' at '}
                        {new Date(selectedSlot.startTime).toLocaleTimeString([],
                          { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <div className="text-xs text-emerald-700 font-medium">
                    Slot is exclusively held for you via Redis reservation
                  </div>
                </div>
              </div>
            </div>

            <div className="card p-5">
              <label className="label">Urgency level</label>
              <div className="space-y-2">
                {URGENCY_OPTIONS.map(opt => {
                  const Icon = opt.icon
                  return (
                    <label key={opt.value}
                      className={`flex items-center gap-3 p-3.5 border-2 rounded-xl cursor-pointer transition-all ${
                        form.urgency === opt.value ? opt.color : 'border-gray-200 hover:border-gray-300 bg-white'
                      }`}>
                      <input type="radio" name="urgency" value={opt.value}
                        checked={form.urgency === opt.value}
                        onChange={e => setForm(f => ({ ...f, urgency: e.target.value }))}
                        className="sr-only" />
                      <Icon className={`w-4 h-4 flex-shrink-0 ${form.urgency === opt.value ? opt.iconColor : 'text-gray-300'}`} />
                      <div>
                        <div className={`text-sm font-semibold ${form.urgency === opt.value ? opt.activeText : 'text-gray-700'}`}>
                          {opt.label}
                        </div>
                        <div className="text-xs text-gray-400">{opt.desc}</div>
                      </div>
                      {form.urgency === opt.value && (
                        <CheckCircle className={`w-4 h-4 ml-auto flex-shrink-0 ${opt.iconColor}`} />
                      )}
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="card p-5">
              <label className="label">Notes (optional)</label>
              <textarea rows={3} value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                className="input resize-none"
                placeholder="Describe your symptoms or reason for visit…" />
            </div>

            <button onClick={handleSubmit} disabled={submitting}
              className="btn-primary w-full flex items-center justify-center gap-2">
              {submitting ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  Confirming…
                </span>
              ) : <><Lock className="w-4 h-4" /> Confirm appointment</>}
            </button>

            <div className="flex items-center gap-2 text-xs text-gray-400 justify-center">
              <Timer className="w-3 h-3" />
              Slot held for 1.5 min — no one else can book it while your countdown runs
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </div>
  )
}
