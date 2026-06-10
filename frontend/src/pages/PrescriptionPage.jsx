import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar } from '../components/Layout'
import {
  Pill, Plus, Trash2, Download, Eye, CheckCircle, Clock,
  FileText, User, Stethoscope, Calendar, ChevronDown,
  Search, AlertCircle, X, Printer, Activity
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Medicine autocomplete list ─────────────────────────────────────────────────

const MEDICINES = [
  'Amoxicillin', 'Ibuprofen', 'Paracetamol', 'Metformin', 'Atorvastatin',
  'Lisinopril', 'Omeprazole', 'Amlodipine', 'Metoprolol', 'Aspirin',
  'Azithromycin', 'Ciprofloxacin', 'Doxycycline', 'Cetirizine', 'Loratadine',
  'Pantoprazole', 'Salbutamol', 'Prednisone', 'Diclofenac', 'Gabapentin',
]

const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'Every 8 hours', 'At bedtime', 'As needed']
const DURATIONS   = ['3 days', '5 days', '7 days', '10 days', '14 days', '21 days', '30 days', 'Ongoing']

// ── Mock prescription history ─────────────────────────────────────────────────

const MOCK_RX = [
  {
    id: 'RX-2026-001',
    date: '2026-05-08',
    doctor: 'Dr. Priya Sharma',
    specialty: 'Cardiology',
    diagnosis: 'Hypertension — Stage 1',
    followUp: '2026-06-08',
    medicines: [
      { name: 'Amlodipine', dosage: '5mg', frequency: 'Once daily', duration: '30 days', notes: 'Take in the morning with water' },
      { name: 'Aspirin', dosage: '75mg', frequency: 'Once daily', duration: 'Ongoing', notes: 'After food' },
    ],
    notes: 'Monitor blood pressure daily. Reduce salt intake. Exercise 30 min daily.',
  },
  {
    id: 'RX-2026-002',
    date: '2026-04-15',
    doctor: 'Dr. James Miller',
    specialty: 'General Medicine',
    diagnosis: 'Viral Upper Respiratory Infection',
    followUp: '2026-04-22',
    medicines: [
      { name: 'Paracetamol', dosage: '500mg', frequency: 'Three times daily', duration: '5 days', notes: 'For fever and pain' },
      { name: 'Cetirizine', dosage: '10mg', frequency: 'Once daily', duration: '7 days', notes: 'At bedtime' },
    ],
    notes: 'Rest, stay hydrated. Return if fever persists beyond 3 days.',
  },
]

// ── Prescription Card (patient view) ──────────────────────────────────────────

function PrescriptionCard({ rx }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
      className="card overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-50 to-cyan-50 border-b border-blue-100 p-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center shadow-sm border border-blue-100">
              <Pill className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <div className="font-bold text-gray-900 text-sm">{rx.id}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <Stethoscope className="w-3 h-3 text-gray-400" />
                <span className="text-xs text-gray-500">{rx.doctor} · {rx.specialty}</span>
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <Calendar className="w-3 h-3" />
              {new Date(rx.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </div>
            <div className="flex gap-1.5 mt-2">
              <button onClick={() => toast.success('Downloading PDF…')}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 px-2 py-1 hover:bg-blue-100 rounded-lg transition-colors">
                <Download className="w-3 h-3" /> PDF
              </button>
              <button onClick={() => setExpanded(e => !e)}
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 px-2 py-1 hover:bg-gray-100 rounded-lg transition-colors">
                <Eye className="w-3 h-3" /> {expanded ? 'Hide' : 'View'}
              </button>
            </div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="badge bg-white text-blue-700 border border-blue-200">{rx.diagnosis}</span>
          {rx.followUp && (
            <span className="badge bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-3 h-3" />
              Follow-up: {new Date(rx.followUp).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            </span>
          )}
        </div>
      </div>

      {/* Medicine summary */}
      <div className="p-4">
        <div className="flex items-center gap-2 text-xs text-gray-500 mb-3">
          <Pill className="w-3.5 h-3.5" />
          {rx.medicines.length} medicine{rx.medicines.length > 1 ? 's' : ''} prescribed
        </div>
        <div className="flex flex-wrap gap-2">
          {rx.medicines.map(m => (
            <span key={m.name} className="badge bg-violet-50 text-violet-700 border border-violet-100">
              {m.name} {m.dosage}
            </span>
          ))}
        </div>
      </div>

      {/* Expanded detail — PDF-style */}
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="mx-4 mb-4 border-2 border-dashed border-blue-200 rounded-2xl overflow-hidden">
              {/* Rx header */}
              <div className="bg-gradient-to-r from-blue-700 to-cyan-600 px-5 py-4 flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-white">
                    <Activity className="w-5 h-5" />
                    <span className="font-bold text-lg">EasyDoc</span>
                  </div>
                  <div className="text-blue-100 text-xs mt-0.5">Digital Prescription</div>
                </div>
                <div className="text-right text-blue-100 text-xs">
                  <div>{rx.id}</div>
                  <div>{new Date(rx.date).toLocaleDateString()}</div>
                </div>
              </div>

              <div className="p-5 space-y-4">
                {/* Doctor + Patient info */}
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="text-gray-400 mb-1 font-medium uppercase tracking-wide">Prescribed by</div>
                    <div className="font-semibold text-gray-800">{rx.doctor}</div>
                    <div className="text-gray-500">{rx.specialty}</div>
                  </div>
                  <div>
                    <div className="text-gray-400 mb-1 font-medium uppercase tracking-wide">Patient</div>
                    <div className="font-semibold text-gray-800">Patient Name</div>
                    <div className="text-gray-500">DOB: 15-Jul-1992</div>
                  </div>
                </div>

                <div>
                  <div className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">Diagnosis</div>
                  <div className="text-sm font-semibold text-gray-800">{rx.diagnosis}</div>
                </div>

                {/* Medicines table */}
                <div>
                  <div className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-2">Medicines</div>
                  <div className="space-y-3">
                    {rx.medicines.map((m, i) => (
                      <div key={m.name} className="flex gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100">
                        <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {i + 1}
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-bold text-gray-900">{m.name} <span className="font-normal text-gray-500">{m.dosage}</span></div>
                          <div className="flex flex-wrap gap-2 mt-1">
                            <span className="text-xs text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full">{m.frequency}</span>
                            <span className="text-xs text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full">{m.duration}</span>
                          </div>
                          {m.notes && <div className="text-xs text-gray-400 mt-1 italic">{m.notes}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {rx.notes && (
                  <div>
                    <div className="text-xs text-gray-400 font-medium uppercase tracking-wide mb-1">Doctor's notes</div>
                    <div className="text-xs text-gray-600 bg-yellow-50 border border-yellow-100 rounded-xl p-3 leading-relaxed">{rx.notes}</div>
                  </div>
                )}

                <div className="border-t border-dashed border-gray-200 pt-3 flex items-center justify-between text-xs text-gray-400">
                  <span>Valid for 30 days from issue date</span>
                  <CheckCircle className="w-4 h-4 text-emerald-500" />
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

// ── Doctor Prescription Form ───────────────────────────────────────────────────

function MedicineRow({ med, index, onChange, onRemove }) {
  const [suggestions, setSuggestions] = useState([])

  const handleNameChange = (val) => {
    onChange(index, 'name', val)
    if (val.length > 1) {
      setSuggestions(MEDICINES.filter(m => m.toLowerCase().includes(val.toLowerCase())).slice(0, 5))
    } else {
      setSuggestions([])
    }
  }

  return (
    <div className="p-4 bg-gray-50 rounded-xl border border-gray-100 space-y-3 relative">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-500">MEDICINE {index + 1}</span>
        {index > 0 && (
          <button onClick={() => onRemove(index)} className="text-red-400 hover:text-red-600 transition-colors">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {/* Name with autocomplete */}
        <div className="col-span-2 relative">
          <input value={med.name} onChange={e => handleNameChange(e.target.value)}
            className="input text-sm" placeholder="Medicine name" />
          {suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg mt-1 z-20 overflow-hidden">
              {suggestions.map(s => (
                <button key={s} type="button"
                  onClick={() => { onChange(index, 'name', s); setSuggestions([]) }}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-blue-50 hover:text-blue-700 transition-colors">
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
        <input value={med.dosage} onChange={e => onChange(index, 'dosage', e.target.value)}
          className="input text-sm" placeholder="Dosage (e.g. 500mg)" />
        <select value={med.frequency} onChange={e => onChange(index, 'frequency', e.target.value)}
          className="input text-sm">
          <option value="">Frequency</option>
          {FREQUENCIES.map(f => <option key={f}>{f}</option>)}
        </select>
        <select value={med.duration} onChange={e => onChange(index, 'duration', e.target.value)}
          className="input text-sm">
          <option value="">Duration</option>
          {DURATIONS.map(d => <option key={d}>{d}</option>)}
        </select>
        <input value={med.notes} onChange={e => onChange(index, 'notes', e.target.value)}
          className="input text-sm" placeholder="Instructions (optional)" />
      </div>
    </div>
  )
}

function DoctorPrescriptionForm() {
  const { user } = useAuth()
  const [submitted, setSubmitted] = useState(false)
  const [form, setForm] = useState({
    patientName: '',
    diagnosis: '',
    medicines: [{ name: '', dosage: '', frequency: '', duration: '', notes: '' }],
    notes: '',
    followUp: '',
  })

  const addMed = () => setForm(f => ({ ...f, medicines: [...f.medicines, { name: '', dosage: '', frequency: '', duration: '', notes: '' }] }))
  const removeMed = (i) => setForm(f => ({ ...f, medicines: f.medicines.filter((_, idx) => idx !== i) }))
  const updateMed = (i, field, val) => setForm(f => ({
    ...f,
    medicines: f.medicines.map((m, idx) => idx === i ? { ...m, [field]: val } : m),
  }))

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!form.patientName || !form.diagnosis || form.medicines[0].name === '') {
      toast.error('Fill in patient name, diagnosis, and at least one medicine.')
      return
    }
    setSubmitted(true)
    toast.success('Prescription issued successfully!')
    setTimeout(() => setSubmitted(false), 3000)
  }

  if (submitted) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
        className="card p-12 text-center">
        <motion.div animate={{ scale: [1, 1.1, 1] }} transition={{ duration: 0.5 }}>
          <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
        </motion.div>
        <h3 className="text-xl font-bold text-gray-900">Prescription issued!</h3>
        <p className="text-gray-500 text-sm mt-2">The patient will receive this prescription immediately.</p>
      </motion.div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Patient + Diagnosis */}
      <div className="card p-5 space-y-4">
        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
          <User className="w-4 h-4 text-blue-500" /> Patient & Diagnosis
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label">Patient name</label>
            <input value={form.patientName} onChange={e => setForm(f => ({ ...f, patientName: e.target.value }))}
              className="input" placeholder="Full name" required />
          </div>
          <div>
            <label className="label">Follow-up date</label>
            <input type="date" value={form.followUp} onChange={e => setForm(f => ({ ...f, followUp: e.target.value }))}
              className="input" min={new Date().toISOString().slice(0, 10)} />
          </div>
        </div>
        <div>
          <label className="label">Diagnosis / chief complaint</label>
          <input value={form.diagnosis} onChange={e => setForm(f => ({ ...f, diagnosis: e.target.value }))}
            className="input" placeholder="e.g. Hypertension Stage 1, Viral URTI…" required />
        </div>
      </div>

      {/* Medicines */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-gray-800 flex items-center gap-2">
            <Pill className="w-4 h-4 text-violet-500" /> Medicines
          </h3>
          <button type="button" onClick={addMed}
            className="flex items-center gap-1.5 text-xs text-blue-600 hover:text-blue-800 font-medium px-3 py-1.5 hover:bg-blue-50 rounded-lg transition-colors">
            <Plus className="w-3.5 h-3.5" /> Add medicine
          </button>
        </div>
        {form.medicines.map((med, i) => (
          <MedicineRow key={i} med={med} index={i} onChange={updateMed} onRemove={removeMed} />
        ))}
      </div>

      {/* Notes */}
      <div className="card p-5 space-y-3">
        <h3 className="font-semibold text-gray-800 flex items-center gap-2">
          <FileText className="w-4 h-4 text-amber-500" /> Clinical notes & instructions
        </h3>
        <textarea rows={4} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
          className="input resize-none"
          placeholder="Dietary advice, lifestyle changes, special instructions, referrals…" />
      </div>

      {/* Submit */}
      <div className="flex gap-3">
        <button type="submit" className="btn-primary flex items-center gap-2 flex-1 justify-center">
          <Printer className="w-4 h-4" />
          Issue prescription
        </button>
        <button type="button" onClick={() => toast.success('Draft saved!')}
          className="btn-secondary flex items-center gap-2">
          <FileText className="w-4 h-4" /> Save draft
        </button>
      </div>
    </form>
  )
}

// ── Main Export ───────────────────────────────────────────────────────────────

export default function PrescriptionPage() {
  const { isDoctor } = useAuth()
  const [tab, setTab]   = useState(isDoctor ? 'write' : 'history')
  const [search, setSearch] = useState('')

  const filtered = MOCK_RX.filter(rx =>
    rx.diagnosis.toLowerCase().includes(search.toLowerCase()) ||
    rx.doctor.toLowerCase().includes(search.toLowerCase()) ||
    rx.medicines.some(m => m.name.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Prescriptions</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isDoctor ? 'Issue and manage digital prescriptions' : 'Your prescription history'}
          </p>
        </div>
      </motion.div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {isDoctor && (
          <button onClick={() => setTab('write')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              tab === 'write' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}>
            Write prescription
          </button>
        )}
        <button onClick={() => setTab('history')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            tab === 'history' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}>
          {isDoctor ? 'Issued prescriptions' : 'My prescriptions'}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {tab === 'write' && isDoctor && (
          <motion.div key="write" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <DoctorPrescriptionForm />
          </motion.div>
        )}

        {tab === 'history' && (
          <motion.div key="history" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
            className="space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input value={search} onChange={e => setSearch(e.target.value)}
                className="input pl-10" placeholder="Search by diagnosis, doctor, or medicine…" />
            </div>

            {filtered.length === 0 ? (
              <div className="card p-12 text-center">
                <Pill className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">No prescriptions found</p>
              </div>
            ) : (
              filtered.map(rx => <PrescriptionCard key={rx.id} rx={rx} />)
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
