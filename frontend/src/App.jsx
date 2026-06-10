import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './context/AuthContext'

import LandingPage            from './pages/LandingPage'
import LoginPage              from './pages/LoginPage'
import RegisterPage           from './pages/RegisterPage'
import PatientDashboard       from './pages/PatientDashboard'
import DoctorDashboard        from './pages/DoctorDashboard'
import BookingPage            from './pages/BookingPage'
import QueuePage              from './pages/QueuePage'
import NotificationsPage      from './pages/NotificationsPage'
import AiAssistantPage        from './pages/AiAssistantPage'
import AdminPage              from './pages/AdminPage'
import DoctorsPage            from './pages/DoctorsPage'
import SettingsPage           from './pages/SettingsPage'
import ConsultationRoomPage   from './pages/ConsultationRoomPage'
import SchedulePage           from './pages/SchedulePage'
import PrescriptionPage       from './pages/PrescriptionPage'
import Layout                 from './components/Layout'

function RequireAuth({ children, roles }) {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user?.role)) return <Navigate to="/" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/"         element={<LandingPage />} />
      <Route path="/login"    element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      {/* Full-screen consultation room (no layout wrapper) */}
      <Route path="/consultation/:id" element={
        <RequireAuth>
          <ConsultationRoomPage />
        </RequireAuth>
      } />

      {/* Protected — inside shared Layout */}
      <Route element={<Layout />}>
        <Route path="/dashboard" element={
          <RequireAuth>
            <PatientDashboard />
          </RequireAuth>
        } />

        <Route path="/doctor" element={
          <RequireAuth roles={['DOCTOR']}>
            <DoctorDashboard />
          </RequireAuth>
        } />

        <Route path="/schedule" element={
          <RequireAuth roles={['DOCTOR']}>
            <SchedulePage />
          </RequireAuth>
        } />

        <Route path="/book" element={
          <RequireAuth roles={['PATIENT']}>
            <BookingPage />
          </RequireAuth>
        } />

        <Route path="/queue" element={
          <RequireAuth>
            <QueuePage />
          </RequireAuth>
        } />

        <Route path="/notifications" element={
          <RequireAuth>
            <NotificationsPage />
          </RequireAuth>
        } />

        <Route path="/ai" element={
          <RequireAuth>
            <AiAssistantPage />
          </RequireAuth>
        } />

        <Route path="/admin" element={
          <RequireAuth roles={['ADMIN']}>
            <AdminPage />
          </RequireAuth>
        } />

        <Route path="/doctors" element={
          <RequireAuth>
            <DoctorsPage />
          </RequireAuth>
        } />

        <Route path="/settings" element={
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        } />

        <Route path="/prescriptions" element={
          <RequireAuth>
            <PrescriptionPage />
          </RequireAuth>
        } />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
