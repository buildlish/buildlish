import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import './styles/globals.css'
import { LoginView } from '../components/auth/LoginView.tsx'
import { Dashboard } from '../components/foundation/Dashboard.tsx'
import { Toaster } from '@/components/ui/sonner'
import { useThemeStore } from '@/stores/theme'
import { useNavigationStore } from '@/stores/navigation'

function ThemeInitializer() {
  const applyTheme = useThemeStore((s) => s.applyTheme)
  React.useEffect(() => {
    applyTheme()
  }, [applyTheme])
  return null
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authToken, setAuthToken] = useState<string | null>(null)

  const handleLogin = async (data: { username: string; password: string; rememberMe?: boolean }) => {
    try {
      const response = await fetch('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Login failed')
      }

      const result = await response.json()
      setAuthToken(result.data.token)
      setIsAuthenticated(true)

      if (data.rememberMe) {
        localStorage.setItem('authToken', result.data.token)
      }
    } catch (error) {
      throw error
    }
  }

  const handleLogout = () => {
    setIsAuthenticated(false)
    setAuthToken(null)
    localStorage.removeItem('authToken')
  }

  React.useEffect(() => {
    useNavigationStore.getState().initFromHash()
    const token = localStorage.getItem('authToken')
    if (token) {
      setAuthToken(token)
      setIsAuthenticated(true)
    }
  }, [])

  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />
  }

  return (
    <Dashboard
      user={{ username: 'Admin' }}
      token={authToken!}
      onLogout={handleLogout}
    />
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeInitializer />
    <App />
    <Toaster />
  </React.StrictMode>,
)
