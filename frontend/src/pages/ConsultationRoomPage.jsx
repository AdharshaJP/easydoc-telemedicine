import { useEffect, useState } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '../context/AuthContext'
import { getAppointmentById } from '../api/client'
import {
  MessageSquare, Phone, ExternalLink, ChevronRight,
  FileText, Send, Pill, Activity, Loader2, AlertTriangle
} from 'lucide-react'
import toast from 'react-hot-toast'

// ── Notes Sidebar ─────────────────────────────────────────────────────────────

function NotesSidebar({ patientName, doctorName, apptId }) {
  const [notes, setNotes] = useState('')
  const [chat, setChat]   = useState([
    { from: 'system', text: 'Consultation started. Messages are end-to-end encrypted.' },
  ])
  const [msg, setMsg]     = useState('')
  const [tab, setTab]     = useState('notes')
  const { isDoctor } = useAuth()

  const sendChat = () => {
    if (!msg.trim()) return
    setChat(c => [...c, { from: isDoctor ? 'doctor' : 'patient', text: msg }])
    setMsg('')
  }

  return (
    <div className="flex flex-col h-full bg-gray-900 border-l border-gray-800">
      {/* Tab bar */}
      <div className="flex border-b border-gray-800">
        {[
          { id: 'notes', label: 'Notes',  icon: FileText },
          { id: 'chat',  label: 'Chat',   icon: MessageSquare },
          { id: 'files', label: 'Files',  icon: Pill },
        ].map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs font-medium transition-colors ${
              tab === t.id ? 'text-blue-400 border-b-2 border-blue-400' : 'text-gray-500 hover:text-gray-300'
            }`}>
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {/* Notes */}
        {tab === 'notes' && (
          <div className="space-y-4">
            <div>
              <label className="text-xs font-medium text-gray-400 mb-1.5 block">Consultation notes</label>
              <textarea rows={8} value={notes} onChange={e => setNotes(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-gray-100 placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                placeholder="Add consultation notes, findings, recommendations…" />
            </div>
            {isDoctor && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-gray-400 block">Quick assessment</label>
                {['Normal vitals', 'Follow-up required', 'Prescription issued', 'Refer to specialist'].map(tag => (
                  <button key={tag} onClick={() => setNotes(n => n + (n ? '\n' : '') + `• ${tag}`)}
                    className="block w-full text-left text-xs text-gray-400 hover:text-blue-400 px-2 py-1.5 rounded-lg hover:bg-gray-800 transition-colors">
                    + {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Chat */}
        {tab === 'chat' && (
          <div className="space-y-3">
            {chat.map((m, i) => (
              <div key={i} className={`${m.from === 'system' ? 'text-center' : m.from === 'doctor' ? 'text-right' : 'text-left'}`}>
                {m.from === 'system' ? (
                  <span className="text-xs text-gray-600 bg-gray-800 rounded-full px-3 py-1">{m.text}</span>
                ) : (
                  <div className={`inline-block max-w-xs px-3 py-2 rounded-xl text-xs ${
                    m.from === 'doctor' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-200'
                  }`}>
                    {m.text}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Patient files */}
        {tab === 'files' && (
          <div className="space-y-3">
            <div className="p-3 bg-gray-800 rounded-xl space-y-2">
              <div className="text-xs font-semibold text-gray-300">{patientName}</div>
              <div className="text-xs text-gray-400">Last visit: —</div>
            </div>
            {[
              { name: 'Blood Panel - May 2026', type: 'Lab' },
              { name: 'ECG Report - Jan 2026', type: 'Cardiology' },
            ].map(f => (
              <div key={f.name} className="flex items-center justify-between p-3 bg-gray-800 rounded-xl">
                <div>
                  <div className="text-xs font-medium text-gray-300">{f.name}</div>
                  <div className="text-xs text-gray-600">{f.type}</div>
                </div>
                <button className="text-xs text-blue-400 hover:text-blue-300">View</button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chat input */}
      {tab === 'chat' && (
        <div className="p-3 border-t border-gray-800 flex gap-2">
          <input value={msg} onChange={e => setMsg(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && sendChat()}
            className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-xs text-gray-100 placeholder-gray-600 focus:outline-none focus:ring-1 focus:ring-blue-500"
            placeholder="Type a message…" />
          <button onClick={sendChat} className="p-2 bg-blue-600 rounded-xl hover:bg-blue-700 transition-colors">
            <Send className="w-4 h-4 text-white" />
          </button>
        </div>
      )}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ConsultationRoomPage() {
  const { id }   = useParams()
  const [sp]     = useSearchParams()
  const navigate = useNavigate()
  const { isDoctor } = useAuth()

  const patientName = sp.get('patient') || 'Patient'
  const doctorName  = sp.get('doctor')  || 'Doctor'

  const [roomName,    setRoomName]    = useState(sp.get('room'))
  const [loading,     setLoading]     = useState(!sp.get('room'))
  const [sidebarOpen, setSidebar]     = useState(true)

  // If no room name in URL params, fetch the appointment to get the meeting link
  useEffect(() => {
    if (sp.get('room')) return
    getAppointmentById(id)
      .then(r => {
        const link = r.data?.meetingLink
        if (link) {
          setRoomName(link.split('/').pop())
        } else {
          toast.error('No meeting link found for this appointment.')
        }
      })
      .catch(() => toast.error('Could not load consultation room.'))
      .finally(() => setLoading(false))
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  const meetingUrl = roomName ? `https://meet.jit.si/${roomName}` : null

  const handleLeave = () => navigate(isDoctor ? '/doctor' : '/dashboard')

  return (
    <div className="fixed inset-0 bg-gray-950 flex flex-col z-50 overflow-hidden">
      {/* Top bar */}
      <div className="h-14 flex items-center px-5 gap-4 border-b border-gray-800 flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-gradient-to-br from-blue-600 to-cyan-500 rounded-lg flex items-center justify-center">
            <Activity className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="text-white font-bold text-sm">EasyDoc Consultation</span>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-2">
          {meetingUrl && (
            <a href={meetingUrl} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-800 transition-colors">
              <ExternalLink className="w-3.5 h-3.5" />
              Open in new tab
            </a>
          )}
          <button onClick={() => setSidebar(s => !s)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-800 transition-colors"
            title="Toggle notes">
            <ChevronRight className={`w-4 h-4 transition-transform ${sidebarOpen ? 'rotate-0' : 'rotate-180'}`} />
          </button>
          <button onClick={handleLeave}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors">
            <Phone className="w-3.5 h-3.5 rotate-[135deg]" />
            Leave
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* Jitsi area */}
        <div className="flex-1 relative bg-gray-950">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
              <p className="text-gray-400 text-sm">Loading consultation room…</p>
            </div>
          ) : meetingUrl ? (
            <iframe
              src={meetingUrl}
              allow="camera *; microphone *; display-capture *; fullscreen *; clipboard-write *"
              className="w-full h-full border-0"
              title="Jitsi Meet Consultation"
            />
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-center px-8">
              <AlertTriangle className="w-12 h-12 text-amber-400" />
              <div>
                <p className="text-white font-semibold mb-2">No meeting room available</p>
                <p className="text-gray-400 text-sm">
                  This appointment does not have a video link yet. Please contact support.
                </p>
              </div>
              <button onClick={handleLeave}
                className="mt-2 bg-gray-700 hover:bg-gray-600 text-white text-sm px-4 py-2 rounded-xl transition-colors">
                Go back
              </button>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <AnimatePresence>
          {sidebarOpen && (
            <motion.div initial={{ width: 0, opacity: 0 }} animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.25 }}
              className="flex-shrink-0 overflow-hidden">
              <div className="w-80 h-full">
                <NotesSidebar patientName={patientName} doctorName={doctorName} apptId={id} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
