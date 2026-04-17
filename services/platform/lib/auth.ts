'use client'

import { create } from 'zustand'

export interface User {
  id: string
  name: string
  email: string
  avatar?: string
}

export interface Project {
  id: string
  name: string
  code: string
  status: string
  plan: string
  userCount: number
  storageUsed: number
  createdAt: string
}

interface AuthState {
  token: string | null
  user: User | null
  isAuthenticated: boolean
  setAuth: (token: string, user: User) => void
  logout: () => void
}

export const useAuth = create<AuthState>((set) => ({
  token: typeof window !== 'undefined' ? localStorage.getItem('bl_token') : null,
  user: typeof window !== 'undefined' ? JSON.parse(localStorage.getItem('bl_user') || 'null') : null,
  isAuthenticated: typeof window !== 'undefined' ? !!localStorage.getItem('bl_token') : false,

  setAuth: (token, user) => {
    localStorage.setItem('bl_token', token)
    localStorage.setItem('bl_user', JSON.stringify(user))
    set({ token, user, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem('bl_token')
    localStorage.removeItem('bl_user')
    set({ token: null, user: null, isAuthenticated: false })
  },
}))

export async function apiFetch<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== 'undefined' ? localStorage.getItem('bl_token') : null
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(path, { ...options, headers })

  const text = await res.text()
  let data: any
  try {
    data = text ? JSON.parse(text) : {}
  } catch {
    throw new Error(res.ok ? 'Invalid response from server' : `Server error: ${res.status}`)
  }

  if (!res.ok) {
    throw new Error(data.error?.message || data.error || 'Request failed')
  }
  return data
}
