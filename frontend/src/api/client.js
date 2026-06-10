import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
})

// Attach JWT from localStorage on every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('easydoc_token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// Redirect to /login on 401
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('easydoc_token')
      localStorage.removeItem('easydoc_user')
      window.location.href = '/login'
    }
    return Promise.reject(err)
  }
)

// ── Auth ─────────────────────────────────────────────────────────────────────
export const register = (data) => api.post('/auth/register', data)
export const login    = (data) => api.post('/auth/login', data)

// ── Doctors ──────────────────────────────────────────────────────────────────
export const getDoctors              = ()               => api.get('/doctors')
export const getDoctorsBySpec        = (spec)           => api.get(`/doctors/specialty/${spec}`)
export const getAvailableDoctorsNow  = (specialty)      => specialty
  ? api.get(`/doctors/available-now?specialty=${encodeURIComponent(specialty)}`)
  : api.get('/doctors/available-now')
export const getDoctorSlots          = (id, date)       => api.get(`/doctors/${id}/slots?date=${date}`)
export const getDoctorMetrics        = (id)             => api.get(`/doctors/${id}/metrics`)
export const getDoctorProfile        = ()               => api.get('/doctors/me')
export const getDoctorWeekSlots      = (date)           => api.get(`/doctors/me/slots/week?date=${date}`)
export const updateDoctorAvailability = (available)     => api.patch('/doctors/me/availability', { available })
export const updateDoctorProfile     = (data)           => api.patch('/doctors/me/profile', data)

// ── Appointments ──────────────────────────────────────────────────────────────
export const bookAppointment         = (data)           => api.post('/appointments', data)
export const getMyAppointments       = ()               => api.get('/appointments/my')
export const getDoctorAppointments   = ()               => api.get('/appointments/doctor')
export const cancelAppointment       = (id)             => api.delete(`/appointments/${id}`)
export const bookEmergencyAppointment = (data)          => api.post('/appointments/emergency', data)
export const respondToEmergency      = (id, action)     => api.patch(`/appointments/${id}/respond`, { action })
export const getAppointmentById      = (id)             => api.get(`/appointments/${id}`)

// ── Slot reservations ─────────────────────────────────────────────────────────
export const reserveSlot         = (slotId)         => api.post(`/slots/${slotId}/reserve`)
export const releaseSlot         = (slotId)         => api.delete(`/slots/${slotId}/reserve`)
export const getMyReservation    = ()               => api.get('/slots/my-reservation')
export const updateSlotStatus    = (slotId, status) => api.patch(`/slots/${slotId}/status`, { status })

// ── Notifications ─────────────────────────────────────────────────────────────
export const getNotifications    = ()               => api.get('/notifications')
export const getUnreadNotifs     = ()               => api.get('/notifications/unread')
export const getUnreadCount      = ()               => api.get('/notifications/count')
export const markNotifRead       = (id)             => api.post(`/notifications/${id}/read`)
export const markAllRead         = ()               => api.post('/notifications/read-all')

// ── Users ─────────────────────────────────────────────────────────────────────
export const getUserProfile      = ()               => api.get('/users/me')
export const updateUserLocation  = (location)       => api.patch('/users/me/location', { location })

// ── AI ────────────────────────────────────────────────────────────────────────
const aiApi = axios.create({ baseURL: import.meta.env.VITE_AI_URL || 'http://localhost:8000' })
export const predictPriority        = (data)        => aiApi.post('/predict/priority', data)
export const predictWaitTime        = (data)        => aiApi.post('/predict/wait-time', data)
export const recommendSpecialist    = (data)        => aiApi.post('/recommend/specialist', data)
export const predictQueueCongestion = (data)        => aiApi.post('/predict/queue-congestion', data)
export const classifySymptoms       = (data)        => aiApi.post('/triage/classify', data)

// ── Doctor recommendation ─────────────────────────────────────────────────────
export const getRecommendedDoctor = (specialty) => specialty
  ? api.get(`/doctors/recommend?specialty=${encodeURIComponent(specialty)}`)
  : api.get('/doctors/recommend')
