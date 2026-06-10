import { useEffect, useState } from 'react'
import { getDoctors } from '../api/client'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Avatar } from '../components/Layout'
import { Search, Star, Calendar, ChevronRight, Stethoscope, Filter } from 'lucide-react'
import toast from 'react-hot-toast'

const SPECIALTIES = [
  'All', 'Cardiology', 'Neurology', 'Orthopedics', 'Dermatology',
  'Pediatrics', 'General Medicine', 'Psychiatry', 'Oncology',
]

const RATINGS = [4, 4.2, 4.5, 4.7, 4.8, 5.0]

export default function DoctorsPage() {
  const [doctors, setDoctors]     = useState([])
  const [loading, setLoading]     = useState(true)
  const [search, setSearch]       = useState('')
  const [specialty, setSpecialty] = useState('All')
  const navigate                  = useNavigate()

  useEffect(() => {
    getDoctors()
      .then(r => setDoctors(r.data))
      .catch(() => toast.error('Could not load doctors.'))
      .finally(() => setLoading(false))
  }, [])

  const filtered = doctors.filter(d => {
    const name = (d.user?.fullName ?? d.fullName ?? '').toLowerCase()
    const spec = (d.specialty ?? '').toLowerCase()
    const q    = search.toLowerCase()
    const matchSearch = !q || name.includes(q) || spec.includes(q)
    const matchSpec   = specialty === 'All' || spec.toLowerCase() === specialty.toLowerCase()
    return matchSearch && matchSpec
  })

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-gray-900">Find a doctor</h1>
        <p className="text-sm text-gray-500 mt-1">
          {doctors.length} verified doctors across multiple specialties
        </p>
      </motion.div>

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={e => setSearch(e.target.value)}
            className="input pl-10" placeholder="Search by name or specialty…" />
        </div>
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <select value={specialty} onChange={e => setSpecialty(e.target.value)}
            className="input pl-9 pr-8 appearance-none min-w-[160px]">
            {SPECIALTIES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
      </div>

      {/* Specialty chips */}
      <div className="flex gap-2 flex-wrap">
        {SPECIALTIES.slice(0, 6).map(s => (
          <button key={s} onClick={() => setSpecialty(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
              specialty === s
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
            }`}>
            {s}
          </button>
        ))}
      </div>

      {/* Doctor grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="skeleton h-48 rounded-2xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center">
          <Stethoscope className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-sm text-gray-400">No doctors found matching your criteria</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((doc, i) => {
            const name   = doc.user?.fullName ?? doc.fullName ?? 'Unknown'
            const rating = RATINGS[doc.id % RATINGS.length]
            return (
              <motion.div key={doc.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="card card-hover p-5 flex flex-col">
                <div className="flex items-center gap-3 mb-4">
                  <Avatar name={name} size="lg" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-gray-900 truncate">Dr. {name}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{doc.specialty}</div>
                    <div className="flex items-center gap-1 mt-1">
                      {[1, 2, 3, 4, 5].map(s => (
                        <Star key={s} className={`w-3 h-3 ${s <= Math.floor(rating) ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`} />
                      ))}
                      <span className="text-xs text-gray-400 ml-1">{rating}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span className="badge bg-emerald-50 text-emerald-700 border border-emerald-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Available
                  </span>
                  <span className="badge bg-blue-50 text-blue-700 border border-blue-100">
                    Verified
                  </span>
                </div>

                <div className="mt-auto">
                  <button
                    onClick={() => navigate('/book', { state: { doctorId: doc.id } })}
                    className="btn-primary w-full flex items-center justify-center gap-2 text-xs py-2">
                    <Calendar className="w-3.5 h-3.5" />
                    Book appointment
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
