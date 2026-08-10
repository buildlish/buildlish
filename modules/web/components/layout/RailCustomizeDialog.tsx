/**
 * RailCustomizeDialog — ClickUp-style customise panel for the
 * CategoryAppRail. Lets the user:
 *
 *   • Hide / show individual sibling apps (checkbox list)
 *   • Toggle the rail's appearance between "icons only" and "icons + labels"
 *
 * Persistence is two-tiered:
 *
 *   • **localStorage** — instant UI feedback. Every change writes
 *     synchronously so the rail re-renders within the same frame.
 *   • **`PUT /api/auth/preferences`** — long-term, cross-device store
 *     in the `user_preferences` row (`railMode`, `railHiddenApps`
 *     columns). Failures fall back to local-only — the user still
 *     gets a working UI even if the API is down.
 *
 * On mount the rail hook calls `hydrateRailPrefsFromServer()` which
 * GETs the user's preferences row and seeds localStorage if the DB
 * has newer values (e.g. the user updated on another device).
 */
import React, { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import * as LucideIcons from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCurrentUser, useToken } from '@/core/AppContext'
import { type AppItem } from '@/stores/navigation'

export type RailMode = 'labels' | 'icons'

// ── Layout prefs ──────────────────────────────────────────────────
// The CANONICAL definition + storage + hook live in ShellKit
// (`useShellPrefs`) so the layout primitives (Shell / TopBar) can
// consume without depending on this application-level dialog. We
// re-export under the old `useLayoutPrefs` name for back-compat with
// any caller that imports from here.
import {
  DEFAULT_LAYOUT,
  DENSITIES,
  loadLayoutPrefs as _loadLayoutPrefs,
  persistLayoutPrefs,
  useShellPrefs,
  type LayoutPrefs,
  type SidebarPosition,
  type TopBarMode,
  type Density,
} from '@/core/ShellKit'

export { DEFAULT_LAYOUT, useShellPrefs as useLayoutPrefs }
export type { LayoutPrefs, SidebarPosition, TopBarMode, Density }

// Density labels live alongside the values so adding a new density
// (e.g. 'cozy') is a one-line edit here, not a JSX hunt.
const DENSITY_LABELS: Record<Density, string> = {
  compact: 'Compact',
  comfortable: 'Comfortable',
  spacious: 'Spacious',
}

function storageKey(prefix: string, userId?: string): string {
  return `rail.${prefix}.${userId || 'anon'}`
}

/** Read the persisted display mode. Falls back to 'labels' (ClickUp default). */
export function loadRailMode(userId?: string): RailMode {
  try {
    const raw = localStorage.getItem(storageKey('mode', userId))
    return raw === 'icons' ? 'icons' : 'labels'
  } catch {
    return 'labels'
  }
}

/** Read the persisted hidden-codes set. */
export function loadHiddenCodes(userId?: string): Set<string> {
  try {
    const raw = localStorage.getItem(storageKey('hidden', userId))
    if (!raw) return new Set()
    const parsed = JSON.parse(raw)
    return new Set(Array.isArray(parsed) ? parsed : [])
  } catch {
    return new Set()
  }
}

/** Back-compat shim — delegates to ShellKit's `loadLayoutPrefs` so
 *  callers that imported from this file keep working unchanged.
 *  New code should import directly from `@/core/ShellKit`. */
export const loadLayoutPrefs = _loadLayoutPrefs

/**
 * Best-effort PUT to /api/auth/preferences. Caller already wrote to
 * localStorage so a failed network call doesn't lose the change.
 */
async function pushPrefsToServer(
  payload: Partial<{ railMode: RailMode; railHiddenApps: string[]; railLayout: LayoutPrefs }>,
  token: string | null,
): Promise<void> {
  if (!token) return
  try {
    await fetch('/api/auth/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    })
  } catch {
    // Network / auth failure — localStorage already holds the change.
  }
}

/**
 * Pull the user_preferences row and seed localStorage with whatever
 * is newer (the DB always wins on first paint after login so a fresh
 * device immediately picks up server-side prefs). Idempotent: safe to
 * call multiple times.
 */
export async function hydrateRailPrefsFromServer(token: string | null, userId?: string): Promise<void> {
  if (!token) return
  try {
    const res = await fetch('/api/auth/preferences', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!res.ok) return
    const json = await res.json()
    const data = json?.data
    if (!data) return
    const mode: RailMode = data.railMode === 'icons' ? 'icons' : 'labels'
    const hidden: string[] = Array.isArray(data.railHiddenApps) ? data.railHiddenApps : []
    // Layout may be absent (older user_preferences row) — default in
    // that case so a fresh server-side payload doesn't blow away a
    // valid local override with `undefined`.
    const layout: LayoutPrefs = {
      sidebar: data?.railLayout?.sidebar === 'right' ? 'right' : 'left',
      topBar: data?.railLayout?.topBar === 'hide' ? 'hide' : 'show',
      density: (DENSITIES as readonly string[]).includes(data?.railLayout?.density) ? data.railLayout.density : DEFAULT_LAYOUT.density,
    }
    try {
      localStorage.setItem(storageKey('mode', userId), mode)
      localStorage.setItem(storageKey('hidden', userId), JSON.stringify(hidden))
      localStorage.setItem(storageKey('layout', userId), JSON.stringify(layout))
    } catch {}
    if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rail:prefs'))
  } catch {
    // Silent — caller already has localStorage defaults.
  }
}

function persistMode(mode: RailMode, userId: string | undefined, token: string | null) {
  try { localStorage.setItem(storageKey('mode', userId), mode) } catch {}
  // Dispatch a same-tab sync event so any mounted useRailPrefs() hook
  // updates without polling. Cross-tab sync uses the native `storage`
  // event which `useRailPrefs` also listens for.
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rail:prefs'))
  void pushPrefsToServer({ railMode: mode }, token)
}
function persistHidden(codes: Set<string>, userId: string | undefined, token: string | null) {
  const arr = [...codes]
  try { localStorage.setItem(storageKey('hidden', userId), JSON.stringify(arr)) } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('rail:prefs'))
  void pushPrefsToServer({ railHiddenApps: arr }, token)
}
// Thin alias so the dialog's UI handlers can call `persistLayout`
// without thinking about which arg shape ShellKit expects. ShellKit's
// `persistLayoutPrefs` already writes the same localStorage key,
// dispatches `rail:prefs`, and PUTs the same /api/auth/preferences
// payload — so we just forward.
const persistLayout = (layout: LayoutPrefs, userId: string | undefined, token: string | null) =>
  persistLayoutPrefs(layout, userId, token)

function getIcon(name?: string): React.ElementType {
  if (!name) return LucideIcons.Box
  const pascal = name.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || LucideIcons.Box
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pool of apps the user can toggle. Usually the same `siblings` the
   *  rail is showing — but the dialog can list more if the parent
   *  passes a wider list. */
  candidates: AppItem[]
  /** Called whenever the user changes the mode or visibility. The
   *  rail can read the persisted values directly, but this lets the
   *  parent re-render immediately without waiting for storage events. */
  onChange?: (state: { mode: RailMode; hidden: Set<string> }) => void
}

export const RailCustomizeDialog: React.FC<Props> = ({ open, onOpenChange, candidates, onChange }) => {
  const user = useCurrentUser()
  const token = useToken()
  const [mode, setMode] = useState<RailMode>(() => loadRailMode(user?.id))
  const [hidden, setHidden] = useState<Set<string>>(() => loadHiddenCodes(user?.id))
  const [layout, setLayout] = useState<LayoutPrefs>(() => loadLayoutPrefs(user?.id))

  // Re-sync when the user changes (logout → other user logs in).
  useEffect(() => {
    setMode(loadRailMode(user?.id))
    setHidden(loadHiddenCodes(user?.id))
    setLayout(loadLayoutPrefs(user?.id))
  }, [user?.id])

  const setModeAndPersist = (next: RailMode) => {
    setMode(next)
    persistMode(next, user?.id, token)
    onChange?.({ mode: next, hidden })
  }

  const toggleApp = (code: string, checked: boolean) => {
    const next = new Set(hidden)
    if (checked) next.delete(code)
    else next.add(code)
    setHidden(next)
    persistHidden(next, user?.id, token)
    onChange?.({ mode, hidden: next })
  }

  /** Partial-update helper — saves any subset of layout fields without
   *  the caller having to spread DEFAULT_LAYOUT every time. */
  const updateLayout = (patch: Partial<LayoutPrefs>) => {
    const next = { ...layout, ...patch }
    setLayout(next)
    persistLayout(next, user?.id, token)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Customise navigation</DialogTitle>
          <DialogDescription>
            Choose which apps appear in the rail and how they're displayed.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 mt-2">
          {/* App visibility list */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">
                Apps in this category
              </p>
              {/* Reset — wipes the hidden set so every app comes back.
                  Without this, a user who unchecks all apps loses the
                  rail UI itself (no entry point to recover) unless they
                  remember which codes to re-enable. */}
              {hidden.size > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const empty = new Set<string>()
                    setHidden(empty)
                    persistHidden(empty, user?.id, token)
                    onChange?.({ mode, hidden: empty })
                  }}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Show all
                </button>
              )}
            </div>
            <div className="space-y-1 max-h-64 overflow-y-auto -mx-1.5 px-1.5">
              {candidates.map((app) => {
                const Icon = getIcon(app.icon)
                const visible = !hidden.has(app.code)
                // Don't let the user uncheck the last visible app —
                // hiding everything also hides the Customise button on
                // the rail, leaving no easy way back. The "Show all"
                // button above is the deliberate escape hatch.
                const visibleCount = candidates.length - hidden.size
                const isLastVisible = visible && visibleCount <= 1
                return (
                  <Label
                    key={app.id}
                    htmlFor={`rail-app-${app.id}`}
                    className={cn(
                      'flex items-center gap-3 px-2 py-1.5 rounded-lg hover:bg-accent/60 cursor-pointer',
                      isLastVisible && 'opacity-60 cursor-not-allowed',
                    )}
                    title={isLastVisible ? "Can't hide the last visible app" : undefined}
                  >
                    <Checkbox
                      id={`rail-app-${app.id}`}
                      checked={visible}
                      disabled={isLastVisible}
                      onCheckedChange={(c) => toggleApp(app.code, c === true)}
                    />
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-md shrink-0"
                      style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
                    >
                      <Icon className="h-3 w-3 text-white" />
                    </span>
                    <span className="text-sm font-medium flex-1 truncate">{app.name}</span>
                  </Label>
                )
              })}
              {candidates.length === 0 && (
                <p className="text-xs text-muted-foreground py-3 px-2">
                  No apps to customise — switch to a category with multiple apps.
                </p>
              )}
            </div>
          </div>

          {/* Appearance toggle — visual swatches like ClickUp */}
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">
              Appearance
            </p>
            <div className="grid grid-cols-2 gap-2">
              <AppearanceCard
                label="Icons only"
                selected={mode === 'icons'}
                onClick={() => setModeAndPersist('icons')}
              >
                <SwatchIconsOnly />
              </AppearanceCard>
              <AppearanceCard
                label="Icons & labels"
                selected={mode === 'labels'}
                onClick={() => setModeAndPersist('labels')}
              >
                <SwatchIconsAndLabels />
              </AppearanceCard>
            </div>
          </div>

          {/* Sidebar position — left or right. Persisted via layout.sidebar
              and consumed by AppShell via useLayoutPrefs() (CSS var
              `--shell-sidebar-side` flips flex order). */}
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">
              Sidebar position
            </p>
            <div className="grid grid-cols-2 gap-2">
              <AppearanceCard
                label="Left"
                selected={layout.sidebar === 'left'}
                onClick={() => updateLayout({ sidebar: 'left' })}
              >
                <SwatchSidebar side="left" />
              </AppearanceCard>
              <AppearanceCard
                label="Right"
                selected={layout.sidebar === 'right'}
                onClick={() => updateLayout({ sidebar: 'right' })}
              >
                <SwatchSidebar side="right" />
              </AppearanceCard>
            </div>
          </div>

          {/* Top bar — show or hide. Hidden frees up vertical space for
              data-heavy screens; the rail itself stays for navigation. */}
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">
              Top bar
            </p>
            <div className="grid grid-cols-2 gap-2">
              <AppearanceCard
                label="Visible"
                selected={layout.topBar === 'show'}
                onClick={() => updateLayout({ topBar: 'show' })}
              >
                <SwatchTopBar visible />
              </AppearanceCard>
              <AppearanceCard
                label="Hidden"
                selected={layout.topBar === 'hide'}
                onClick={() => updateLayout({ topBar: 'hide' })}
              >
                <SwatchTopBar visible={false} />
              </AppearanceCard>
            </div>
          </div>

          {/* Density — controls spacing across forms / lists / cards.
              The shell maps to `--shell-density` CSS var which downstream
              components multiply into padding / gap utilities. */}
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground/70 font-medium">
              Density
            </p>
            <div
              className="grid gap-2"
              style={{ gridTemplateColumns: `repeat(${DENSITIES.length}, minmax(0, 1fr))` }}
            >
              {DENSITIES.map((d) => (
                <AppearanceCard
                  key={d}
                  label={DENSITY_LABELS[d]}
                  selected={layout.density === d}
                  onClick={() => updateLayout({ density: d })}
                >
                  <SwatchDensity density={d} />
                </AppearanceCard>
              ))}
            </div>
          </div>

          {/* Reset to defaults — the layout swatches have no
              undo/cancel; this is the bail-out path if a user picks a
              combo they don't like. */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setLayout({ ...DEFAULT_LAYOUT })
                persistLayout({ ...DEFAULT_LAYOUT }, user?.id, token)
              }}
              className="text-[11px] font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Reset layout to defaults
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ── Visual swatches for the appearance picker ─────────────────────

function AppearanceCard({
  label, selected, onClick, children,
}: {
  label: string
  selected: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group flex flex-col items-center gap-2 p-3 rounded-xl border bg-card transition-all',
        selected
          ? 'border-primary ring-2 ring-primary/30 shadow-sm'
          : 'border-border hover:border-border/80 hover:shadow-xs',
      )}
      aria-pressed={selected}
    >
      <div className="w-full h-16 rounded-md bg-muted/50 flex items-center justify-center overflow-hidden">
        {children}
      </div>
      <span className={cn('text-xs font-medium', selected && 'text-primary')}>{label}</span>
    </button>
  )
}

function SwatchIconsOnly() {
  return (
    <div className="flex flex-col items-center gap-1.5 py-1">
      <div className="h-3.5 w-3.5 rounded-sm bg-foreground/70" />
      <div className="h-3.5 w-3.5 rounded-sm bg-foreground/40" />
      <div className="h-3.5 w-3.5 rounded-sm bg-foreground/40" />
    </div>
  )
}

function SwatchIconsAndLabels() {
  return (
    <div className="flex flex-col items-center gap-1.5 py-1">
      <div className="flex flex-col items-center gap-0.5">
        <div className="h-3 w-3 rounded-sm bg-foreground/70" />
        <div className="h-1 w-5 rounded-full bg-foreground/70" />
      </div>
      <div className="flex flex-col items-center gap-0.5">
        <div className="h-3 w-3 rounded-sm bg-foreground/40" />
        <div className="h-1 w-5 rounded-full bg-foreground/40" />
      </div>
    </div>
  )
}

/** Sidebar position swatch — narrow column on left or right, with a
 *  larger content area beside it. Mirrors the AppShell layout. */
function SwatchSidebar({ side }: { side: 'left' | 'right' }) {
  return (
    <div className={cn('w-full h-full flex gap-1 p-1', side === 'right' && 'flex-row-reverse')}>
      <div className="w-2.5 h-full rounded-sm bg-foreground/70" />
      <div className="flex-1 h-full rounded-sm bg-foreground/20" />
    </div>
  )
}

/** Top-bar visibility swatch — header band above content vs. content
 *  edge-to-edge. */
function SwatchTopBar({ visible }: { visible: boolean }) {
  return (
    <div className="w-full h-full flex flex-col gap-1 p-1">
      {visible && <div className="h-1.5 w-full rounded-sm bg-foreground/70" />}
      <div className="flex-1 w-full rounded-sm bg-foreground/20" />
    </div>
  )
}

/** Per-density swatch dimensions. Single source of truth — adding a
 *  density requires one line here, not a ternary cascade. */
const SWATCH_SPEC: Record<Density, { rows: number; gap: string }> = {
  compact:     { rows: 4, gap: 'gap-0.5' },
  comfortable: { rows: 3, gap: 'gap-1' },
  spacious:    { rows: 2, gap: 'gap-2' },
}

/** Density swatch — number + spacing of stacked rows hints at
 *  resulting list / form density. */
function SwatchDensity({ density }: { density: Density }) {
  const { rows, gap } = SWATCH_SPEC[density]
  return (
    <div className={cn('w-full h-full flex flex-col py-1.5 px-2', gap)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-1 w-full rounded-full bg-foreground/40" />
      ))}
    </div>
  )
}

/** Hook that returns the current rail prefs and setters. Components
 *  that need to react to changes (the rail itself) subscribe here
 *  instead of re-reading storage on every render.
 *
 *  On mount the hook also hydrates from `/api/auth/preferences` so a
 *  fresh device / different browser immediately picks up server-side
 *  prefs the user set elsewhere. Cached in localStorage to keep the
 *  first paint instant even when the API is slow / offline. */
export function useRailPrefs(): {
  mode: RailMode
  hidden: Set<string>
  setMode: (m: RailMode) => void
  toggleHidden: (code: string, hide: boolean) => void
} {
  const user = useCurrentUser()
  const token = useToken()
  const [mode, setMode] = useState<RailMode>(() => loadRailMode(user?.id))
  const [hidden, setHidden] = useState<Set<string>>(() => loadHiddenCodes(user?.id))

  // Hydrate from the server once per user-session. If the DB has
  // newer values they get written into localStorage and emit the
  // `rail:prefs` event, which the listener below catches.
  useEffect(() => {
    void hydrateRailPrefsFromServer(token, user?.id)
  }, [token, user?.id])

  useEffect(() => {
    setMode(loadRailMode(user?.id))
    setHidden(loadHiddenCodes(user?.id))
    // Cross-tab + same-tab sync — listen to storage events and a
    // custom 'rail:prefs' event that persist helpers dispatch.
    const refresh = () => {
      setMode(loadRailMode(user?.id))
      setHidden(loadHiddenCodes(user?.id))
    }
    window.addEventListener('storage', refresh)
    window.addEventListener('rail:prefs', refresh as any)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('rail:prefs', refresh as any)
    }
  }, [user?.id])

  return {
    mode,
    hidden,
    setMode: (m) => {
      persistMode(m, user?.id, token)
      setMode(m)
    },
    toggleHidden: (code, hide) => {
      const next = new Set(hidden)
      if (hide) next.add(code)
      else next.delete(code)
      persistHidden(next, user?.id, token)
      setHidden(next)
    },
  }
}

// `useLayoutPrefs` is exported from the top of this file as an alias
// of ShellKit's `useShellPrefs` — no duplicate hook lives here. The
// shell primitives consume the same hook directly from ShellKit;
// this re-export keeps existing application call sites working
// without an import-path migration.

