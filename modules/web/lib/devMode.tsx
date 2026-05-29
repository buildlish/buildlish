import React from 'react'
import { useCurrentUser } from '@/core/AppContext'

/**
 * Developer mode — the platform's "show me the technical bits" switch.
 *
 * Two independent conditions must both be true for a `<DevOnly>` child
 * (or `useDevMode()` consumer) to see anything:
 *
 *   1. The signed-in user belongs to the `developer` group.
 *   2. The session-scoped dev-mode flag is on (URL `?debug=1` or the
 *      persisted localStorage toggle).
 *
 * This mirrors Odoo's `base.group_no_one` + developer-mode model.
 * Membership-only is intentionally not enough: an admin who is a
 * permanent member of `developer` can still browse the polished
 * non-technical UI day-to-day, then flip dev mode on when they need
 * to look at raw IDs, JSON snapshots, version history details, or
 * the module manager.
 *
 * The URL flag survives navigation via `?debug=1`. Once set, it is
 * mirrored into localStorage so a refresh doesn't drop it. `?debug=0`
 * clears both.
 */

const STORAGE_KEY = 'buildlish:devMode'
const DEVELOPER_GROUP = 'developer'

function readUrlFlag(): boolean | null {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  if (!params.has('debug')) return null
  const raw = params.get('debug')
  if (raw === '0' || raw === 'false' || raw === 'off') return false
  return true
}

function readStorageFlag(): boolean {
  if (typeof window === 'undefined') return false
  try { return window.localStorage.getItem(STORAGE_KEY) === '1' } catch { return false }
}

function writeStorageFlag(on: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (on) window.localStorage.setItem(STORAGE_KEY, '1')
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {}
}

interface DevModeContextValue {
  /** True iff the user is in `developer` AND the dev flag is on. */
  isDevMode: boolean
  /** True iff the user is a member of the `developer` group. */
  isDeveloper: boolean
  /** Flip the dev flag. No-ops for non-developers. */
  setDevMode: (on: boolean) => void
  /** Convenience toggle for a keyboard shortcut / status-bar button. */
  toggleDevMode: () => void
}

const DevModeContext = React.createContext<DevModeContextValue | null>(null)

export function DevModeProvider({ children }: { children: React.ReactNode }) {
  const user = useCurrentUser()
  const groups: string[] = Array.isArray((user as any)?.groups) ? (user as any).groups : []
  const isDeveloper = groups.includes(DEVELOPER_GROUP)

  // Initial state: URL wins, then localStorage, else off. We only
  // honour either signal if the user is a developer — a non-dev with
  // `?debug=1` in their URL should not see technical surfaces.
  const [flag, setFlag] = React.useState<boolean>(() => {
    const url = readUrlFlag()
    if (url !== null) return url
    return readStorageFlag()
  })

  // Re-read the URL when the user changes (login/logout) — landing
  // logged-in with `?debug=1` should enable dev mode immediately.
  React.useEffect(() => {
    const url = readUrlFlag()
    if (url !== null) {
      setFlag(url)
      writeStorageFlag(url)
    }
  }, [user?.id])

  const setDevMode = React.useCallback((on: boolean) => {
    setFlag(on)
    writeStorageFlag(on)
  }, [])

  const toggleDevMode = React.useCallback(() => {
    setFlag((cur) => {
      const next = !cur
      writeStorageFlag(next)
      return next
    })
  }, [])

  const value = React.useMemo<DevModeContextValue>(() => ({
    isDevMode: isDeveloper && flag,
    isDeveloper,
    setDevMode,
    toggleDevMode,
  }), [isDeveloper, flag, setDevMode, toggleDevMode])

  return <DevModeContext.Provider value={value}>{children}</DevModeContext.Provider>
}

/** Returns `{ isDevMode, isDeveloper, setDevMode, toggleDevMode }`. */
export function useDevMode(): DevModeContextValue {
  const ctx = React.useContext(DevModeContext)
  if (!ctx) {
    // Tolerate being used outside the provider — components rendered
    // during boot/login should treat dev mode as off rather than crash.
    return { isDevMode: false, isDeveloper: false, setDevMode: () => {}, toggleDevMode: () => {} }
  }
  return ctx
}

/**
 * `<DevOnly>` — renders children only when dev mode is on (developer
 * group membership AND the dev flag). The single gate to put around
 * technical surfaces: module manager actions, raw-JSON viewers,
 * internal IDs, version-history detail panes.
 *
 * Pass `fallback` to render something for non-dev users (e.g. an
 * "Enable developer mode" CTA).
 */
export function DevOnly({
  children,
  fallback = null,
}: {
  children: React.ReactNode
  fallback?: React.ReactNode
}) {
  const { isDevMode } = useDevMode()
  if (!isDevMode) return <>{fallback}</>
  return <>{children}</>
}
