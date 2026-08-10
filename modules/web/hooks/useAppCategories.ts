import { useEffect, useState } from 'react'
import { useToken } from '@/core/AppContext'

/**
 * AppCategory — mirrors the `app_categories` row shape returned by the
 * auto-CRUD endpoint at `GET /api/v1/app_categories`. The shape stays
 * narrow on purpose; UI consumers don't need every column.
 */
export type AppCategorySpan = 'hero' | 'tall' | 'normal' | 'auto'

export interface AppCategory {
  id: string
  code: string
  name: string
  icon?: string
  color?: string
  hue?: string
  sequence: number
  kind: 'workspace' | 'system' | 'hidden'
  /** Bento tile size. 'auto' = renderer decides from sort position. */
  span: AppCategorySpan
}

/**
 * Module-level cache — categories rarely change at runtime and three
 * components (AppLauncher, BentoCategoriesWidget, HomeShell) all want
 * the same data on mount. Stale data is fine: the launcher refetches
 * on remount and is cheap; a manual refresh from the admin UI would
 * flush the cache itself.
 */
let cache: AppCategory[] | null = null
let inflight: Promise<AppCategory[]> | null = null
const subscribers = new Set<(c: AppCategory[]) => void>()

async function fetchOnce(token: string): Promise<AppCategory[]> {
  if (cache) return cache
  if (inflight) return inflight
  inflight = (async () => {
    try {
      // Order by sequence so consumers can render in the admin-chosen
      // order without extra sorting in the component. `limit=0` is the
      // server-side "no cap" sentinel — categories are bounded by humans
      // (a handful per workspace), never by data, so paginating is
      // wrong-shaped.
      const res = await fetch('/api/v1/app_categories?limit=0&order=sequence', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return []
      const body = await res.json()
      const rows: AppCategory[] = (body?.data || []).map((r: any) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        icon: r.icon,
        color: r.color,
        hue: r.hue,
        sequence: Number(r.sequence ?? 100),
        kind: (r.kind as AppCategory['kind']) || 'workspace',
        span: (r.span as AppCategorySpan) || 'auto',
      }))
      cache = rows
      for (const s of subscribers) s(rows)
      return rows
    } catch {
      return []
    } finally {
      inflight = null
    }
  })()
  return inflight
}

/** Drop the cache — call from admin UIs after editing a category. */
export function invalidateAppCategories(): void {
  cache = null
}

/**
 * React hook — returns the current category list and a `loading` flag.
 * Components that need only a few categories (e.g. the System fold)
 * can derive what they need from the returned array.
 */
export function useAppCategories(): { categories: AppCategory[]; loading: boolean } {
  const token = useToken()
  const [categories, setCategories] = useState<AppCategory[]>(cache || [])
  const [loading, setLoading] = useState<boolean>(!cache)

  useEffect(() => {
    let cancelled = false
    const sub = (c: AppCategory[]) => {
      if (!cancelled) setCategories(c)
    }
    subscribers.add(sub)
    if (!cache && token) {
      void fetchOnce(token).then((c) => {
        if (!cancelled) {
          setCategories(c)
          setLoading(false)
        }
      })
    } else if (cache) {
      setLoading(false)
    }
    return () => {
      cancelled = true
      subscribers.delete(sub)
    }
  }, [token])

  return { categories, loading }
}

/**
 * Derived helpers — these stay in the hook module so all three call
 * sites compute the same shapes from the same source.
 */
export function systemCategoryCodes(categories: AppCategory[]): Set<string> {
  return new Set(categories.filter((c) => c.kind === 'system').map((c) => c.code))
}

export function hiddenCategoryCodes(categories: AppCategory[]): Set<string> {
  return new Set(categories.filter((c) => c.kind === 'hidden').map((c) => c.code))
}

export function workspaceCategoryCodes(categories: AppCategory[]): Set<string> {
  return new Set(categories.filter((c) => c.kind === 'workspace').map((c) => c.code))
}

export function categoryMetaByCode(categories: AppCategory[]): Map<string, AppCategory> {
  return new Map(categories.map((c) => [c.code, c]))
}
