import type { WebPage } from './api'

const ERP_API_URL = process.env.ERP_API_URL || 'http://localhost:3000'

async function erpFetch<T>(path: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(`${ERP_API_URL}/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options?.headers },
    })
    if (!res.ok) return null
    return res.json()
  } catch {
    return null
  }
}

// ── Types ──

export interface WebRouteRecord {
  id: string
  name: string
  path: string
  method: string
  routeType: 'page' | 'collection' | 'api' | 'redirect' | 'rewrite'
  pageId?: string | null
  collectionModel?: string | null
  collectionSlugField?: string | null
  collectionFilter?: Record<string, unknown> | null
  target?: string | null
  statusCode?: number | null
  layoutId?: string | null
  specificity: number
  middleware?: unknown
  caching?: string
  cacheTtl?: number
  isActive: boolean
  projectId: string
}

export type ResolvedRoute =
  | { kind: 'page'; page: WebPage; layoutId?: string | null; params: Record<string, string | string[]> }
  | { kind: 'collection'; page: WebPage; record: Record<string, unknown>; layoutId?: string | null; params: Record<string, string | string[]> }
  | { kind: 'redirect'; target: string; statusCode: number }
  | { kind: 'rewrite'; target: string }
  | { kind: 'not_found' }

// ── Path pattern matcher ──

/**
 * Convert a WebRoute path pattern into a regex + param-name list.
 *   /products              → ^/products$, []
 *   /products/[slug]       → ^/products/([^/]+)$, ['slug']
 *   /docs/[...path]        → ^/docs/(.+)$, ['path'] (catch-all)
 *   /docs/[[...path]]      → ^/docs(?:/(.+))?$, ['path'] (optional catch-all)
 */
function compilePattern(pattern: string): { re: RegExp; params: string[] } {
  const params: string[] = []
  let regex = '^'

  const segments = pattern.split('/').filter((s) => s.length > 0)
  if (segments.length === 0) return { re: /^\/?$/, params }

  for (const seg of segments) {
    regex += '/'
    const opt = seg.match(/^\[\[\.\.\.([^\]]+)\]\]$/)
    if (opt) {
      // Optional catch-all — strip the leading slash we just added
      regex = regex.slice(0, -1) + '(?:/(.+))?'
      params.push(opt[1])
      continue
    }
    const catchAll = seg.match(/^\[\.\.\.([^\]]+)\]$/)
    if (catchAll) {
      regex += '(.+)'
      params.push(catchAll[1])
      continue
    }
    const dyn = seg.match(/^\[([^\]]+)\]$/)
    if (dyn) {
      regex += '([^/]+)'
      params.push(dyn[1])
      continue
    }
    // Literal segment — escape regex meta
    regex += seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  regex += '/?$'
  return { re: new RegExp(regex), params }
}

function extractParams(match: RegExpMatchArray, params: string[]): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {}
  for (let i = 0; i < params.length; i++) {
    const raw = match[i + 1]
    if (raw === undefined) continue
    // Catch-all params arrive as 'a/b/c' → split into array
    out[params[i]] = raw.includes('/') ? raw.split('/') : raw
  }
  return out
}

// ── Resolver ──

/**
 * Fetch all routes for a project, sorted by specificity (highest first).
 */
async function getActiveRoutes(projectId: string): Promise<WebRouteRecord[]> {
  const data = await erpFetch<{ data: WebRouteRecord[] }>(
    `/data/web_routes?projectId=${projectId}&isActive=true&sort=-specificity&limit=500`
  )
  return (data as any)?.data ?? []
}

async function getPageById(id: string): Promise<WebPage | null> {
  const data = await erpFetch<{ data: WebPage }>(`/data/web_pages/${id}`)
  return (data as any)?.data ?? null
}

async function getCollectionRecord(
  model: string,
  slugField: string,
  slug: string,
  filter?: Record<string, unknown> | null,
): Promise<Record<string, unknown> | null> {
  const qs: string[] = [`${encodeURIComponent(slugField)}=${encodeURIComponent(slug)}`]
  if (filter) {
    for (const [k, v] of Object.entries(filter)) {
      qs.push(`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    }
  }
  qs.push('limit=1')
  const data = await erpFetch<{ data: Record<string, unknown>[] }>(`/data/${encodeURIComponent(model)}?${qs.join('&')}`)
  return (data as any)?.data?.[0] ?? null
}

/**
 * Resolve a URL path into a render target.
 *
 * Resolution order:
 *   1. Active WebRoute records, walked in specificity-descending order
 *   2. Fallback to WebPage by slug (legacy single-segment behavior)
 *   3. Homepage when path is empty / "/"
 *   4. not_found
 */
export async function resolveRoute(projectId: string, path: string): Promise<ResolvedRoute> {
  const normalized = '/' + path.split('/').filter(Boolean).join('/')

  // 1. WebRoute records
  const routes = await getActiveRoutes(projectId)
  for (const route of routes) {
    const { re, params: paramNames } = compilePattern(route.path)
    const m = normalized.match(re)
    if (!m) continue

    const params = extractParams(m, paramNames)

    if (route.routeType === 'redirect') {
      return { kind: 'redirect', target: route.target || '/', statusCode: route.statusCode || 302 }
    }
    if (route.routeType === 'rewrite') {
      return { kind: 'rewrite', target: route.target || '/' }
    }
    if (route.routeType === 'collection' && route.collectionModel && route.collectionSlugField) {
      const slugVal = params[route.collectionSlugField]
      const slug = Array.isArray(slugVal) ? slugVal.join('/') : (slugVal ?? '')
      if (!slug) continue
      const record = await getCollectionRecord(route.collectionModel, route.collectionSlugField, slug, route.collectionFilter)
      if (!record) continue
      if (!route.pageId) continue
      const page = await getPageById(route.pageId)
      if (!page) continue
      return { kind: 'collection', page, record, layoutId: route.layoutId, params }
    }
    if (route.routeType === 'page' && route.pageId) {
      const page = await getPageById(route.pageId)
      if (!page) continue
      return { kind: 'page', page, layoutId: route.layoutId, params }
    }
  }

  // 2. Empty path / "/" → homepage fallback (legacy behavior)
  if (normalized === '/' || normalized === '') {
    const data = await erpFetch<{ data: WebPage[] }>(
      `/data/web_pages?projectId=${projectId}&isHomepage=true&status=published&limit=1`
    )
    const page = (data as any)?.data?.[0] ?? null
    if (page) return { kind: 'page', page, layoutId: page.layoutId, params: {} }
  }

  // 3. Single-segment slug fallback
  const segments = path.split('/').filter(Boolean)
  if (segments.length === 1) {
    const data = await erpFetch<{ data: WebPage[] }>(
      `/data/web_pages?projectId=${projectId}&slug=${encodeURIComponent(segments[0])}&status=published&limit=1`
    )
    const page = (data as any)?.data?.[0] ?? null
    if (page) return { kind: 'page', page, layoutId: page.layoutId, params: { slug: segments[0] } }
  }

  return { kind: 'not_found' }
}
