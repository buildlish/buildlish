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

/**
 * Best-effort PUT to /api/auth/preferences. Caller already wrote to
 * localStorage so a failed network call doesn't lose the change.
 */
async function pushPrefsToServer(
  payload: Partial<{ railMode: RailMode; railHiddenApps: string[] }>,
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
    try {
      localStorage.setItem(storageKey('mode', userId), mode)
      localStorage.setItem(storageKey('hidden', userId), JSON.stringify(hidden))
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

  // Re-sync when the user changes (logout → other user logs in).
  useEffect(() => {
    setMode(loadRailMode(user?.id))
    setHidden(loadHiddenCodes(user?.id))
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

