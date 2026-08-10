import { useEffect, useMemo, useState } from 'react'
import { useToken } from '@/core/AppContext'

/**
 * Raw menu row — the API shape, before any tree-building or app-scoped
 * filtering. Consumers (Navigation sidebar, HeaderNavigation top bar,
 * CommandPalette) all derive their own shape from this.
 */
export interface RawMenu {
  id: string
  name: string
  code: string
  description?: string
  icon?: string
  path?: string
  type?: string
  sequence?: number
  level?: number
  parent_id?: string | { id: string } | null
  app_id?: string | { id: string } | null
  parentId?: string | { id: string } | null
  appId?: string | { id: string } | null
  isActive?: boolean
  is_active?: boolean
  isVisible?: boolean
  is_visible?: boolean
  model?: string
  view_type?: string
  view_id?: string
  metadata?: any
  url?: string
}

/**
 * Module-level cache — menus rarely change at runtime, but three
 * navigation surfaces (Navigation sidebar, HeaderNavigation top bar,
 * CommandPalette) all mount in parallel and historically each issued
 * its own identical fetch. Sharing the cache cuts the boot pressure on
 * the menus endpoint by 3× and lets the second/third surface render
 * instantly with no network round trip.
 *
 * Cache strategy mirrors `useAppCategories`: a single in-memory array,
 * an in-flight promise so concurrent first-mounts coalesce, and a
 * subscriber set so a refresh from one consumer propagates to all.
 */
let cache: RawMenu[] | null = null
let inflight: Promise<RawMenu[]> | null = null
const subscribers = new Set<(rows: RawMenu[]) => void>()

async function fetchOnce(token: string, retries = 8): Promise<RawMenu[]> {
  if (cache) return cache
  if (inflight) return inflight
  inflight = (async () => {
    try {
      const domain = encodeURIComponent(JSON.stringify([['is_active', '=', true]]))
      // `limit=0` is the server-side "no cap" sentinel. Menus are
      // bounded by UI surfaces (≈ a few hundred per installed module
      // tree) — paginating would silently truncate the sidebar.
      const res = await fetch(`/api/v1/menus?limit=0&sort=sequence&domain=${domain}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      })
      // Boot window: web module loads last, so the menus route can 503
      // / 404 for a few seconds before the router mounts. Retry with
      // backoff rather than caching an empty result.
      if ((res.status === 503 || res.status === 404) && retries > 0) {
        inflight = null
        await new Promise((r) => setTimeout(r, 3000))
        return fetchOnce(token, retries - 1)
      }
      if (!res.ok) return []
      const body = await res.json()
      const rows: RawMenu[] = body?.data || []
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

/** Drop the cache — call after admin edits or module install/upgrade. */
export function invalidateMenus(): void {
  cache = null
}

/**
 * React hook — returns the cached menus + a `loading` flag. Components
 * that need the tree shape (children resolved by parent_id) should
 * build that view themselves from the returned array; this hook
 * deliberately stays shape-agnostic so each navigation surface can
 * project the same source into the structure it needs.
 */
export function useMenus(): { menus: RawMenu[]; loading: boolean } {
  const token = useToken()
  const [menus, setMenus] = useState<RawMenu[]>(cache || [])
  const [loading, setLoading] = useState<boolean>(!cache)

  useEffect(() => {
    let cancelled = false
    const sub = (rows: RawMenu[]) => {
      if (!cancelled) setMenus(rows)
    }
    subscribers.add(sub)
    if (!cache && token) {
      void fetchOnce(token).then((rows) => {
        if (!cancelled) {
          setMenus(rows)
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

  return { menus, loading }
}

/**
 * Minimal "MenuItem" shape the navigation surfaces all converge on.
 * Each surface (sidebar, top-bar, command palette) typed its own
 * version locally; pulling the shape into one place means we don't get
 * type drift when a new field (`url`, `metadata.component`) is added.
 */
export interface MenuTreeNode {
  id: string
  name: string
  code: string
  description?: string
  icon?: string
  path: string
  type: string
  sequence: number
  level: number
  parentId?: string
  appId?: string
  isActive: boolean
  isVisible: boolean
  model?: string
  view_type?: string
  view_id?: string
  metadata?: any
  url?: string
  children: MenuTreeNode[]
}

const fkId = (val: any): string | undefined =>
  typeof val === 'object' && val?.id ? val.id : val

/**
 * Project raw menu rows into a root-first tree, sorted by sequence at
 * every level. Pure function — call it from a `useMemo` so the tree
 * rebuilds only when the underlying rows change. Shared so all three
 * navigation surfaces produce structurally identical trees.
 */
export function buildMenuTree(rows: RawMenu[]): MenuTreeNode[] {
  const byId = new Map<string, MenuTreeNode>()
  const roots: MenuTreeNode[] = []
  for (const m of rows as any[]) {
    byId.set(m.id, {
      id: m.id,
      name: m.name,
      code: m.code,
      description: m.description,
      icon: m.icon,
      path: m.path || `/${m.code}`,
      type: m.type || 'menu',
      sequence: m.sequence || 0,
      level: m.level || 0,
      parentId: fkId(m.parentId ?? m.parent_id),
      appId: fkId(m.appId ?? m.app_id),
      isActive: m.isActive !== false && m.is_active !== false,
      isVisible: m.isVisible !== false && m.is_visible !== false,
      model: m.model,
      view_type: m.view_type,
      view_id: m.view_id,
      metadata: m.metadata,
      url: m.url,
      children: [],
    })
  }
  byId.forEach((node) => {
    if (node.parentId && byId.has(node.parentId)) {
      const parent = byId.get(node.parentId)!
      parent.children.push(node)
      parent.children.sort((a, b) => a.sequence - b.sequence)
    } else {
      roots.push(node)
    }
  })
  roots.sort((a, b) => a.sequence - b.sequence)
  return roots
}

/** Convenience: cached source + memoized tree in one call. */
export function useMenuTree(): { tree: MenuTreeNode[]; loading: boolean } {
  const { menus, loading } = useMenus()
  const tree = useMemo(() => buildMenuTree(menus), [menus])
  return { tree, loading }
}
