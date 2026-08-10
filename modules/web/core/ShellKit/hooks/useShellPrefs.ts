/**
 * useShellPrefs — user-scoped layout chrome preferences.
 *
 * Lives in ShellKit so the primitives (Shell, TopBar, ContextSidebar)
 * can consume it without depending on the application-level customise
 * dialog. The dialog re-exports + drives this hook; layout primitives
 * just read.
 *
 * Three settings today:
 *   • sidebar  — 'left' | 'right' (flips Shell flex direction)
 *   • topBar   — 'show' | 'hide'  (TopBar renders null when hide)
 *   • density  — 'compact' | 'comfortable' | 'spacious'
 *                (Shell sets `--shell-density-scale`; primitives
 *                multiply padding/gap against it)
 *
 * Persistence is two-tiered:
 *   • localStorage — instant UI feedback within the same frame
 *   • `PUT /api/auth/preferences { railLayout: {…} }` — long-term,
 *     cross-device. The /api/auth/preferences endpoint already merges
 *     into the user_preferences row.
 *
 * Cross-tab + same-tab sync happens through the existing `rail:prefs`
 * CustomEvent + the native `storage` event — the rail and shell
 * picker share one channel.
 */

import { useEffect, useState } from 'react'

export type SidebarPosition = 'left' | 'right'
export type TopBarMode = 'show' | 'hide'

// Density options — the single source of truth. UI components iterate
// this list to render their option cards; the Density type derives from
// it, so adding a new density (e.g. 'cozy') only requires one edit.
export const DENSITIES = ['compact', 'comfortable', 'spacious'] as const
export type Density = (typeof DENSITIES)[number]
const isDensity = (v: unknown): v is Density =>
  typeof v === 'string' && (DENSITIES as readonly string[]).includes(v)

export interface LayoutPrefs {
  sidebar: SidebarPosition
  topBar: TopBarMode
  density: Density
}

export const DEFAULT_LAYOUT: LayoutPrefs = {
  sidebar: 'left',
  topBar: 'show',
  density: 'comfortable',
}

// ── Storage ────────────────────────────────────────────────────────

function storageKey(userId?: string): string {
  return `rail.layout.${userId || 'anon'}`
}

export function loadLayoutPrefs(userId?: string): LayoutPrefs {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(storageKey(userId)) : null
    if (!raw) return { ...DEFAULT_LAYOUT }
    const parsed = JSON.parse(raw) || {}
    return {
      sidebar: parsed.sidebar === 'right' ? 'right' : 'left',
      topBar: parsed.topBar === 'hide' ? 'hide' : 'show',
      density: isDensity(parsed.density) ? parsed.density : DEFAULT_LAYOUT.density,
    }
  } catch {
    return { ...DEFAULT_LAYOUT }
  }
}

export function persistLayoutPrefs(layout: LayoutPrefs, userId: string | undefined, token: string | null): void {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey(userId), JSON.stringify(layout))
      window.dispatchEvent(new CustomEvent('rail:prefs'))
    }
  } catch { /* private mode — fall through */ }
  if (!token) return
  // Best-effort server sync. Failure is silent — localStorage already
  // holds the change, so the same browser keeps the user's choice.
  void fetch('/api/auth/preferences', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ railLayout: layout }),
  }).catch(() => {})
}

/**
 * Pull the user_preferences row and overwrite local layout with
 * whatever the server has. Called from `hydrateRailPrefsFromServer`
 * (the rail's hydrate function) — kept here as a public export so
 * standalone shell harnesses can warm the layout without the rail.
 */
export async function hydrateLayoutFromServer(token: string | null, userId?: string): Promise<void> {
  if (!token || typeof window === 'undefined') return
  try {
    const res = await fetch('/api/auth/preferences', { headers: { Authorization: `Bearer ${token}` } })
    if (!res.ok) return
    const json = await res.json()
    const railLayout = json?.data?.railLayout
    const layout: LayoutPrefs = {
      sidebar: railLayout?.sidebar === 'right' ? 'right' : 'left',
      topBar: railLayout?.topBar === 'hide' ? 'hide' : 'show',
      density: isDensity(railLayout?.density) ? railLayout.density : DEFAULT_LAYOUT.density,
    }
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(layout))
      window.dispatchEvent(new CustomEvent('rail:prefs'))
    } catch { /* private mode */ }
  } catch { /* silent */ }
}

// ── Hook ───────────────────────────────────────────────────────────

/**
 * Read + mutate the current user's layout chrome prefs. Caller can
 * pass `userId` + `token` to enable persistence; without them the
 * hook still works against `'anon'` localStorage so previews and
 * unauth flows render with the live shape.
 *
 * Shell primitives call this with no args — they don't need to know
 * about user identity. The customise dialog passes user + token so
 * its mutations sync to the server.
 */
export function useShellPrefs(opts: { userId?: string; token?: string | null } = {}): {
  layout: LayoutPrefs
  setLayout: (patch: Partial<LayoutPrefs>) => void
  reset: () => void
} {
  const [layout, setLayout] = useState<LayoutPrefs>(() => loadLayoutPrefs(opts.userId))

  useEffect(() => {
    setLayout(loadLayoutPrefs(opts.userId))
    if (typeof window === 'undefined') return
    const refresh = () => setLayout(loadLayoutPrefs(opts.userId))
    window.addEventListener('storage', refresh)
    window.addEventListener('rail:prefs', refresh as any)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('rail:prefs', refresh as any)
    }
  }, [opts.userId])

  return {
    layout,
    setLayout: (patch) => {
      const next = { ...layout, ...patch }
      persistLayoutPrefs(next, opts.userId, opts.token ?? null)
      setLayout(next)
    },
    reset: () => {
      const next = { ...DEFAULT_LAYOUT }
      persistLayoutPrefs(next, opts.userId, opts.token ?? null)
      setLayout(next)
    },
  }
}
