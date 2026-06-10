import { createContext, useContext, useEffect, useState } from 'react'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('easydoc_user')
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  const login = (userData) => {
    localStorage.setItem('easydoc_user', JSON.stringify(userData))
    localStorage.setItem('easydoc_token', userData.token)
    setUser(userData)
  }

  const logout = () => {
    localStorage.removeItem('easydoc_user')
    localStorage.removeItem('easydoc_token')
    setUser(null)
  }

  const isAuthenticated = !!user
  const isDoctor  = user?.role === 'DOCTOR'
  const isAdmin   = user?.role === 'ADMIN'
  const isPatient = user?.role === 'PATIENT'

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated, isDoctor, isAdmin, isPatient }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
