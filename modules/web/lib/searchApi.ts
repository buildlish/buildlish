import type { FilterGroup } from '@/types/view.types'

/**
 * Parameters for the server-side search endpoint.
 * Sent as POST body to /api/v1/:model/search
 */
export interface SearchParams {
  /** Text search query */
  search?: string
  /** Advanced filter group (server converts to domain) */
  filters?: FilterGroup
  /** Raw domain expression (quick/auto filters, backward compat) */
  domain?: any[] | null
  /** Whether to include cross-model search results */
  crossModel?: boolean
  /** Pagination */
  page?: number
  limit?: number
  /** Sorting: field name, prefix with '-' for DESC */
  sort?: string
  /** Auto-filter field=value pairs */
  autoFilters?: Record<string, string>
  /** Predefined filter domain (from quick filter selection) */
  quickDomain?: any[] | null
  /** Multi-column sort rules */
  orderBy?: Array<{ field: string; direction: 'asc' | 'desc' }>
}

export interface CrossModelResult {
  field: string
  fieldLabel: string
  relation: string
  records: Array<{ id: string; displayName: string }>
}

export interface SearchResponse {
  success: boolean
  data: any[]
  meta: {
    total: number
    page: number
    limit: number
    pages: number
  }
  crossModelResults?: CrossModelResult[]
}

/**
 * Resolve endpoint: model name → API endpoint.
 * Uses /api/data/:model which is the gateway proxy endpoint.
 */
function resolveEndpoint(model: string): string {
  return `/api/data/${model}`
}

/**
 * Call the server-side search endpoint.
 * POST /api/data/:model/search
 *
 * The server handles:
 * - FilterGroup → Domain conversion
 * - Text search across all text-type fields
 * - Cross-model relational search
 * - Domain merging (quick filters + auto filters + advanced filters + text search)
 */
export async function serverSearch(
  model: string,
  params: SearchParams,
  token: string,
  signal?: AbortSignal
): Promise<SearchResponse> {
  const endpoint = resolveEndpoint(model)

  // Clean up params — don't send empty values
  const body: Record<string, any> = {}
  if (params.search?.trim()) body.search = params.search.trim()
  if (params.filters && hasConditions(params.filters)) body.filters = params.filters
  if (params.domain && params.domain.length > 0) body.domain = params.domain
  if (params.quickDomain && params.quickDomain.length > 0) body.quickDomain = params.quickDomain
  if (params.autoFilters && Object.keys(params.autoFilters).length > 0) body.autoFilters = params.autoFilters
  if (params.crossModel) body.crossModel = true
  if (params.page) body.page = params.page
  if (params.limit) body.limit = params.limit
  if (params.sort) body.sort = params.sort
  if (params.orderBy && params.orderBy.length > 0) body.orderBy = params.orderBy

  const response = await fetch(`${endpoint}/search`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal,
  })

  if (!response.ok) {
    throw new Error(`Search failed: ${response.status}`)
  }

  return response.json()
}

/**
 * Check if a FilterGroup has any conditions (non-empty).
 */
function hasConditions(group: FilterGroup): boolean {
  if (group.conditions.length > 0) return true
  return group.groups.some(hasConditions)
}

/**
 * Build quick filter domain from predefined filter selection.
 * This is a simple extraction from the view definition's filter list.
 */
export function getQuickFilterDomain(definition: any, selectedFilter: string): any[] | null {
  if (!selectedFilter || selectedFilter === 'all') return null
  const filter = definition.filters?.find((f: any) => f.id === selectedFilter)
  if (filter?.domain && filter.domain.length > 0) return filter.domain
  return null
}
