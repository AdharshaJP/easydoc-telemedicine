import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { getDoctorProfile, updateDoctorProfile, getUserProfile, updateUserLocation } from '../api/client'
import { motion } from 'framer-motion'
import { Avatar } from '../components/Layout'
import { SPECIALTIES } from './RegisterPage'
import {
  User, Bell, Shield, Palette, ChevronRight, ChevronDown,
  Save, Check, Eye, EyeOff, Lock, Smartphone, Stethoscope, MapPin
} from 'lucide-react'
import toast from 'react-hot-toast'

const TABS = [
  { id: 'profile',       label: 'Profile',        icon: User },
  { id: 'notifications', label: 'Notifications',  icon: Bell },
  { id: 'security',      label: 'Security',       icon: Shield },
  { id: 'appearance',    label: 'Appearance',     icon: Palette },
]

function Toggle({ checked, onChange }) {
  return (
    <button type="button" onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
        checked ? 'bg-blue-600' : 'bg-gray-200'
      }`}>
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-6' : 'translate-x-1'
      }`} />
    </button>
  )
}

export default function SettingsPage() {
  const { user }          = useAuth()
  const isDoctor          = user?.role === 'DOCTOR'
  const [tab, setTab]     = useState('profile')
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [showOld, setShowOld] = useState(false)
  const [showNew, setShowNew] = useState(false)

  const [profile, setProfile] = useState({
    fullName:  user?.fullName ?? '',
    email:     user?.email ?? '',
    phone:     '',
    bio:       '',
    specialty: 'General Medicine',
    location:  '',
  })

  const [notifPrefs, setNotifPrefs] = useState({
    emailNotifs:          true,
    smsNotifs:            false,
    pushNotifs:           true,
    appointmentReminders: true,
    queueUpdates:         true,
    aiInsights:           false,
  })

  const [security, setSecurity] = useState({
    oldPassword: '', newPassword: '', confirm: ''
  })

  const [theme, setTheme] = useState('light')

  useEffect(() => {
    getUserProfile()
      .then(r => setProfile(p => ({ ...p, location: r.data.location ?? '' })))
      .catch(() => {})
    if (!isDoctor) return
    getDoctorProfile()
      .then(r => setProfile(p => ({ ...p, specialty: r.data.specialty ?? 'General Medicine' })))
      .catch(() => {})
  }, [isDoctor])

  const handleSave = async () => {
    setSaving(true)
    try {
      if (tab === 'profile') {
        if (isDoctor) await updateDoctorProfile({ specialty: profile.specialty })
        await updateUserLocation(profile.location)
      }
      setSaved(true)
      toast.success('Settings saved!')
      setTimeout(() => setSaved(false), 2000)
    } catch {
      toast.error('Could not save settings.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage your account preferences</p>
      </motion.div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar */}
        <div className="md:w-56 flex-shrink-0">
          <div className="card p-2 space-y-0.5">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all text-left ${
                  tab === t.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }`}>
                <t.icon className={`w-4 h-4 flex-shrink-0 ${tab === t.id ? 'text-blue-600' : 'text-gray-400'}`} />
                {t.label}
                {tab === t.id && <ChevronRight className="w-3 h-3 ml-auto text-blue-400" />}
              </button>
            ))}
          </div>

          <div className="card p-4 mt-4 text-center">
            <Avatar name={user?.fullName} size="lg" />
            <div className="mt-3">
              <div className="text-sm font-semibold text-gray-900">{user?.fullName}</div>
              <div className="text-xs text-gray-400">{user?.role}</div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <motion.div key={tab} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }} className="card p-6 space-y-6">

            {/* Profile */}
            {tab === 'profile' && (
              <>
                <h2 className="section-title">Profile information</h2>
                <div className="space-y-4">
                  <div>
                    <label className="label">Full name</label>
                    <input value={profile.fullName}
                      onChange={e => setProfile(p => ({ ...p, fullName: e.target.value }))}
                      className="input" placeholder="Your full name" />
                  </div>
                  <div>
                    <label className="label">Email address</label>
                    <input type="email" value={profile.email}
                      onChange={e => setProfile(p => ({ ...p, email: e.target.value }))}
                      className="input" placeholder="you@example.com" />
                  </div>
                  <div>
                    <label className="label">Phone number</label>
                    <div className="relative">
                      <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input value={profile.phone}
                        onChange={e => setProfile(p => ({ ...p, phone: e.target.value }))}
                        className="input pl-10" placeholder="+1 (555) 000-0000" />
                    </div>
                  </div>
                  <div>
                    <label className="label">Bio (optional)</label>
                    <textarea rows={3} value={profile.bio}
                      onChange={e => setProfile(p => ({ ...p, bio: e.target.value }))}
                      className="input resize-none"
                      placeholder="A short bio about yourself…" />
                  </div>

                  <div>
                    <label className="label">Location</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input value={profile.location}
                        onChange={e => setProfile(p => ({ ...p, location: e.target.value }))}
                        className="input pl-10"
                        placeholder="e.g. Mumbai, India or London, UK" />
                    </div>
                    <p className="text-xs text-gray-400 mt-1">
                      Used to show localised emergency contacts in the AI Health Assistant.
                    </p>
                  </div>

                  {/* Specialty — only for doctors */}
                  {isDoctor && (
                    <div>
                      <label className="label">Specialty</label>
                      <div className="relative">
                        <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        <select
                          value={profile.specialty}
                          onChange={e => setProfile(p => ({ ...p, specialty: e.target.value }))}
                          className="input pl-10 pr-8 appearance-none cursor-pointer">
                          {SPECIALTIES.map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      </div>
                      <p className="text-xs text-gray-400 mt-1">
                        This specialty is shown to patients when they search for doctors.
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Notifications */}
            {tab === 'notifications' && (
              <>
                <h2 className="section-title">Notification preferences</h2>
                <div className="space-y-4">
                  {[
                    { key: 'emailNotifs',          label: 'Email notifications',   desc: 'Receive updates via email' },
                    { key: 'smsNotifs',            label: 'SMS notifications',     desc: 'Get text messages for appointments' },
                    { key: 'pushNotifs',           label: 'Push notifications',    desc: 'Browser push notifications' },
                    { key: 'appointmentReminders', label: 'Appointment reminders', desc: '24h before your appointment' },
                    { key: 'queueUpdates',         label: 'Queue updates',         desc: 'Real-time queue position changes' },
                    { key: 'aiInsights',           label: 'AI health insights',    desc: 'Weekly AI-generated health tips' },
                  ].map(item => (
                    <div key={item.key} className="flex items-center justify-between p-3.5 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{item.label}</div>
                        <div className="text-xs text-gray-400 mt-0.5">{item.desc}</div>
                      </div>
                      <Toggle
                        checked={notifPrefs[item.key]}
                        onChange={v => setNotifPrefs(p => ({ ...p, [item.key]: v }))}
                      />
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Security */}
            {tab === 'security' && (
              <>
                <h2 className="section-title">Change password</h2>
                <div className="space-y-4">
                  <div>
                    <label className="label">Current password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input type={showOld ? 'text' : 'password'} value={security.oldPassword}
                        onChange={e => setSecurity(s => ({ ...s, oldPassword: e.target.value }))}
                        className="input pl-10 pr-10" placeholder="Current password" />
                      <button type="button" onClick={() => setShowOld(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showOld ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="label">New password</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input type={showNew ? 'text' : 'password'} value={security.newPassword}
                        onChange={e => setSecurity(s => ({ ...s, newPassword: e.target.value }))}
                        className="input pl-10 pr-10" placeholder="New password (min 6 chars)" />
                      <button type="button" onClick={() => setShowNew(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="label">Confirm new password</label>
                    <input type="password" value={security.confirm}
                      onChange={e => setSecurity(s => ({ ...s, confirm: e.target.value }))}
                      className="input" placeholder="Repeat new password" />
                  </div>
                  <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
                    Password changes require re-authentication. You will be logged out after updating.
                  </div>
                </div>
              </>
            )}

            {/* Appearance */}
            {tab === 'appearance' && (
              <>
                <h2 className="section-title">Appearance</h2>
                <div className="space-y-4">
                  <div>
                    <label className="label">Theme</label>
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { value: 'light',  label: 'Light',  preview: 'bg-white border-gray-200' },
                        { value: 'dark',   label: 'Dark',   preview: 'bg-gray-900 border-gray-700' },
                        { value: 'system', label: 'System', preview: 'bg-gradient-to-br from-white to-gray-900 border-gray-400' },
                      ].map(t => (
                        <button key={t.value} onClick={() => setTheme(t.value)}
                          className={`p-4 rounded-xl border-2 transition-all text-center ${
                            theme === t.value ? 'border-blue-500' : 'border-gray-200 hover:border-gray-300'
                          }`}>
                          <div className={`w-full h-12 rounded-lg border mb-2 ${t.preview}`} />
                          <div className="text-xs font-medium text-gray-700">{t.label}</div>
                          {theme === t.value && (
                            <div className="mt-1 text-blue-500">
                              <Check className="w-3 h-3 mx-auto" />
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl text-xs text-blue-700">
                    Dark mode is coming soon. Currently only light mode is supported.
                  </div>
                </div>
              </>
            )}

            {/* Save button */}
            <div className="pt-2 border-t border-gray-100">
              <button onClick={handleSave} disabled={saving}
                className={`btn-primary flex items-center gap-2 transition-all disabled:opacity-70 ${saved ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}>
                {saving ? (
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                ) : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                {saving ? 'Saving…' : saved ? 'Saved!' : 'Save changes'}
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
