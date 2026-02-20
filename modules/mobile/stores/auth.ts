import { create } from 'zustand'
import {
  apiFetch,
  persistTokens,
  loadPersistedTokens,
  clearPersistedTokens,
  setApiToken,
  setApiLocale,
} from '../lib/api'
import { useLocaleStore } from './locale'
import { useThemeStore } from './theme'

interface User {
  id: string
  username: string
  displayName?: string
  email?: string
  language?: string
  direction?: 'ltr' | 'rtl'
  languageId?: string
  companyId?: string
  companyName?: string
  avatar?: string
}

interface AuthState {
  isAuthenticated: boolean
  isLoading: boolean
  token: string | null
  user: User | null

  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  restoreSession: () => Promise<boolean>
  setUser: (user: User) => void
}

function applyUserPreferences(user: User, preferences?: any) {
  // Apply locale from user profile
  if (user.language) {
    const direction = user.direction || 'ltr'
    useLocaleStore.getState().setLocale(user.language, direction, user.languageId)
    setApiLocale(user.language)
  }

  // Apply theme preferences
  if (preferences?.theme) {
    useThemeStore.getState().setTheme(preferences.theme)
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  isAuthenticated: false,
  isLoading: true,
  token: null,
  user: null,

  login: async (username, password) => {
    const result = await apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    const token = result.token || result.data?.token
    const user = result.user || result.data?.user
    const refreshToken = result.refreshToken || result.data?.refreshToken
    const preferences = result.data?.preferences

    await persistTokens(token, refreshToken)
    setApiToken(token)
    applyUserPreferences(user, preferences)
    set({ isAuthenticated: true, token, user, isLoading: false })
  },

  logout: async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' })
    } catch {}
    await clearPersistedTokens()
    setApiToken(null)
    set({ isAuthenticated: false, token: null, user: null })
  },

  restoreSession: async () => {
    set({ isLoading: true })
    const hasToken = await loadPersistedTokens()
    if (!hasToken) {
      set({ isLoading: false })
      return false
    }
    try {
      const result = await apiFetch('/api/auth/me')
      if (result.success && result.user) {
        applyUserPreferences(result.user)
        set({ isAuthenticated: true, user: result.user, isLoading: false })
        return true
      }
    } catch {}
    await clearPersistedTokens()
    setApiToken(null)
    set({ isAuthenticated: false, isLoading: false })
    return false
  },

  setUser: (user) => set({ user }),
}))
