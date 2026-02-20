import React, { useState } from 'react'
import ReactDOM from 'react-dom/client'
import './styles/globals.css'
import { LoginView } from '../components/auth/LoginView.tsx'
import { AppShell } from '../components/layout/AppShell.tsx'
import { Toaster } from '@/components/ui/sonner'
import { useThemeStore } from '@/stores/theme'
import { useNavigationStore } from '@/stores/navigation'
import { useLocaleStore } from '@/stores/locale'
import { applyPreferences, startPreferenceSync, stopPreferenceSync } from '@/stores/preferences'
// i18n auto-loads all modules/*/i18n/*.ts via import.meta.glob
import '@/lib/i18n'
// Page registry auto-discovers modules/*/components/pages/*.tsx
import '@/lib/pageRegistry'
import { TranslationProvider } from '@/lib/TranslationContext'

// ── Global fetch interceptor: auto-add X-Locale header on API requests ──
const _origFetch = window.fetch
window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : (input as Request).url
  if (url.includes('/api/')) {
    const locale = useLocaleStore.getState().locale || 'en_US'
    const headers = new Headers(init?.headers)
    if (!headers.has('X-Locale')) {
      headers.set('X-Locale', locale)
    }
    init = { ...init, headers }
  }
  return _origFetch.call(window, input, init)
}

function ThemeInitializer() {
  const applyTheme = useThemeStore((s) => s.applyTheme)
  React.useEffect(() => {
    applyTheme()
  }, [applyTheme])
  return null
}

function LocaleInitializer() {
  const applyDirection = useLocaleStore((s) => s.applyDirection)
  React.useEffect(() => {
    applyDirection()
  }, [applyDirection])
  return null
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [user, setUser] = useState<any>(null)
  const setLocale = useLocaleStore((s) => s.setLocale)

  /** Apply user language to locale store */
  const applyUserLocale = (userProfile: any) => {
    if (userProfile?.language) {
      const locale = userProfile.language.replace('-', '_')
      setLocale(locale, userProfile.direction || 'ltr', userProfile.languageId)
    }
  }

  const clearSession = () => {
    stopPreferenceSync()
    setIsAuthenticated(false)
    setAuthToken(null)
    setUser(null)
    localStorage.removeItem('authToken')
  }

  /** Fetch user profile from /api/auth/me. Returns true on success, redirects to login on failure. */
  const fetchProfile = async (token: string): Promise<boolean> => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` },
      })
      if (res.ok) {
        const result = await res.json()
        if (result.success && result.user) {
          setUser(result.user)
          applyUserLocale(result.user)
          return true
        }
      }
      // Token invalid or expired — redirect to login
      clearSession()
      return false
    } catch {
      clearSession()
      return false
    }
  }

  const handleLogin = async (data: { username: string; password: string; rememberMe?: boolean }) => {
    try {
      const response = await fetch('/api/auth/login', {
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
      const token = result.token || result.data?.token
      setAuthToken(token)
      setIsAuthenticated(true)

      // Apply DB-stored preferences (theme, color, radius, locale, direction)
      const prefs = result.data?.preferences || result.preferences
      if (prefs) {
        applyPreferences(prefs)
      }

      // Store user profile from login response, then always fetch full profile
      const userProfile = result.user || result.data?.user
      if (userProfile) {
        setUser(userProfile)
        // Only apply user locale if no DB preferences overrode it
        if (!prefs?.locale) applyUserLocale(userProfile)
      }
      // Always fetch full profile from DB to ensure all fields are present
      await fetchProfile(token)

      // Start syncing store changes back to DB
      startPreferenceSync(token)

      if (data.rememberMe) {
        localStorage.setItem('authToken', token)
      }
    } catch (error) {
      throw error
    }
  }

  const handleLogout = () => {
    clearSession()
  }

  React.useEffect(() => {
    useNavigationStore.getState().initFromHash()
    const token = localStorage.getItem('authToken')
    if (token) {
      setAuthToken(token)
      setIsAuthenticated(true)
      // Validate token & fetch profile — redirects to login if invalid
      fetchProfile(token).then((ok) => {
        if (ok) startPreferenceSync(token)
      })
    }
  }, [])

  if (!isAuthenticated) {
    return <LoginView onLogin={handleLogin} />
  }

  // Wait for user profile to load from DB before rendering dashboard
  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  return (
    <AppShell
      user={user}
      token={authToken!}
      onLogout={handleLogout}
      onUserUpdated={(updated) => setUser(updated)}
    />
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeInitializer />
    <LocaleInitializer />
    <TranslationProvider>
      <App />
      <Toaster />
    </TranslationProvider>
  </React.StrictMode>,
)
