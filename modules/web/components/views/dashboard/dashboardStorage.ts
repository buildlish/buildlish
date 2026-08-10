import type { DashboardLayoutItem } from '@/types/view.types'

/**
 * Per-user, per-dashboard layout persistence.
 *
 * Layouts are keyed by `{viewId}` and stored under a single localStorage
 * key. Future direction: mirror these into `user_preferences` via the
 * existing preferences API so layouts roam across devices. The shape is
 * intentionally minimal so the migration is mechanical.
 */

const KEY = 'buildlish:dashboard:layouts'

interface LayoutsBlob {
  [viewId: string]: {
    layout: DashboardLayoutItem[]
    /** Last time this layout was edited — used for cache eviction
     *  decisions if the blob ever grows too large. */
    updatedAt: number
  }
}

function read(): LayoutsBlob {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function write(blob: LayoutsBlob): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(blob))
  } catch {
    // Quota exceeded or storage disabled — fall through silently.
  }
}

export function loadLayout(viewId: string): DashboardLayoutItem[] | null {
  const blob = read()
  return blob[viewId]?.layout || null
}

export function saveLayout(viewId: string, layout: DashboardLayoutItem[]): void {
  const blob = read()
  blob[viewId] = { layout, updatedAt: Date.now() }
  write(blob)
}

export function clearLayout(viewId: string): void {
  const blob = read()
  delete blob[viewId]
  write(blob)
}
