import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ErrorKind =
  | 'render'        // React component render / lifecycle error
  | 'uncaught'      // window.onerror — uncaught script error
  | 'promise'       // unhandled promise rejection
  | 'console'       // console.error(...) call
  | 'network'       // fetch failed (non-2xx OR transport error)
  | 'api'           // structured API error envelope from backend
  | 'validation'    // form/field validation
  | 'server'        // server-side error received via SSE
  | 'manual'        // captureError(...) call

export interface CapturedError {
  id: string
  kind: ErrorKind
  message: string
  stack?: string
  timestamp: number

  // Source location (when available)
  source?: {
    file?: string
    line?: number
    column?: number
  }

  // React component stack (render errors)
  componentStack?: string

  // Network/API context
  request?: {
    method?: string
    url?: string
    status?: number
    statusText?: string
    body?: string
  }
  response?: {
    status?: number
    headers?: Record<string, string>
    body?: any
  }

  // SQL context (server errors)
  sql?: {
    query?: string
    params?: any[]
    code?: string
  }

  // Arbitrary extra fields
  extra?: Record<string, any>
}

interface ErrorState {
  errors: CapturedError[]
  panelOpen: boolean
  filter: ErrorKind | 'all'
  paused: boolean
  maxRetained: number
  unreadCount: number

  add: (err: Omit<CapturedError, 'id' | 'timestamp'> & { id?: string; timestamp?: number }) => void
  clear: () => void
  dismiss: (id: string) => void
  setPanelOpen: (open: boolean) => void
  setFilter: (filter: ErrorKind | 'all') => void
  setPaused: (paused: boolean) => void
  markRead: () => void
}

// Use a stable id generator so duplicate-suppression works deterministically.
let counter = 0
function nextId(): string {
  counter += 1
  return `${Date.now().toString(36)}-${counter.toString(36)}`
}

export const useErrorStore = create<ErrorState>()(
  persist(
    (set, get) => ({
      errors: [],
      panelOpen: false,
      filter: 'all',
      paused: false,
      maxRetained: 200,
      unreadCount: 0,

      add: (incoming) => {
        if (get().paused) return
        const err: CapturedError = {
          id: incoming.id || nextId(),
          timestamp: incoming.timestamp || Date.now(),
          kind: incoming.kind,
          message: incoming.message,
          stack: incoming.stack,
          source: incoming.source,
          componentStack: incoming.componentStack,
          request: incoming.request,
          response: incoming.response,
          sql: incoming.sql,
          extra: incoming.extra,
        }
        // Dedupe: collapse identical errors within 3 seconds. We compare
        // message (and source-file if present) but ignore kind, because the
        // same underlying issue often surfaces both as a render error AND a
        // console error (React logs both via its componentDidCatch flow).
        const window = 3000
        for (const recent of get().errors) {
          if (err.timestamp - recent.timestamp > window) break
          if (recent.message === err.message
              && (recent.source?.file || '') === (err.source?.file || '')) {
            return
          }
        }
        const next = [err, ...get().errors].slice(0, get().maxRetained)
        set({ errors: next, unreadCount: get().unreadCount + 1 })
      },

      clear: () => set({ errors: [], unreadCount: 0 }),
      dismiss: (id) => set({ errors: get().errors.filter((e) => e.id !== id) }),
      setPanelOpen: (open) => set({ panelOpen: open, unreadCount: open ? 0 : get().unreadCount }),
      setFilter: (filter) => set({ filter }),
      setPaused: (paused) => set({ paused }),
      markRead: () => set({ unreadCount: 0 }),
    }),
    {
      name: 'buildlish-errors',
      // Only persist UI prefs, not the error feed itself (avoids stale-data pollution after reload).
      partialize: (s) => ({ panelOpen: s.panelOpen, filter: s.filter, paused: s.paused, maxRetained: s.maxRetained }) as any,
    },
  ),
)

/**
 * Programmatic capture from anywhere in the app.
 *
 *   captureError({ kind: 'validation', message: 'Email required', source: { file: 'LoginView.tsx' } })
 */
export function captureError(input: Omit<CapturedError, 'id' | 'timestamp'>): void {
  useErrorStore.getState().add(input)
}
