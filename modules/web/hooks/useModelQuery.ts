import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { serverSearch, type SearchParams, type SearchResponse } from '@/lib/searchApi'
import { modelToEndpoint } from '@/lib/utils'

/**
 * Query key factory for model data — ensures consistent cache keys.
 */
export const modelKeys = {
  all: (model: string) => ['model', model] as const,
  list: (model: string, params: Record<string, unknown>) =>
    ['model', model, 'list', params] as const,
  detail: (model: string, id: string) =>
    ['model', model, 'detail', id] as const,
  views: (model: string, type: string) =>
    ['model', model, 'view', type] as const,
}

// ── List Query ────────────────────────────────────────────────────────

interface UseModelListOptions {
  model: string
  token: string
  page: number
  pageSize: number
  searchParams?: SearchParams
  sortRules?: Array<{ field: string; direction: 'asc' | 'desc' }>
  enabled?: boolean
}

export function useModelList({
  model,
  token,
  page,
  pageSize,
  searchParams,
  sortRules,
  enabled = true,
}: UseModelListOptions) {
  return useQuery<SearchResponse>({
    queryKey: modelKeys.list(model, {
      page,
      pageSize,
      search: searchParams?.search,
      domain: searchParams?.domain,
      filters: searchParams?.filters,
      quickDomain: searchParams?.quickDomain,
      autoFilters: searchParams?.autoFilters,
      sortRules,
    }),
    queryFn: ({ signal }) =>
      serverSearch(
        model,
        {
          ...searchParams,
          page,
          limit: pageSize,
          orderBy: sortRules && sortRules.length > 0 ? sortRules : undefined,
        },
        token,
        signal,
      ),
    enabled: enabled && !!model && !!token,
    placeholderData: keepPreviousData,
  })
}

// ── Bulk Search Query (Kanban, Calendar, Tree, Gantt — loads all records) ──

interface UseModelSearchOptions {
  model: string
  token: string
  searchParams?: SearchParams
  limit?: number
  enabled?: boolean
}

export function useModelSearch({
  model,
  token,
  searchParams,
  limit = 500,
  enabled = true,
}: UseModelSearchOptions) {
  return useQuery<SearchResponse>({
    queryKey: modelKeys.list(model, {
      search: searchParams?.search,
      domain: searchParams?.domain,
      filters: searchParams?.filters,
      autoFilters: searchParams?.autoFilters,
      quickDomain: searchParams?.quickDomain,
      limit,
    }),
    queryFn: ({ signal }) =>
      serverSearch(model, { ...searchParams, limit }, token, signal),
    enabled: enabled && !!model && !!token,
    placeholderData: keepPreviousData,
  })
}

// ── Detail Query ──────────────────────────────────────────────────────

interface UseModelDetailOptions {
  model: string
  id: string
  token: string
  enabled?: boolean
}

export function useModelDetail({
  model,
  id,
  token,
  enabled = true,
}: UseModelDetailOptions) {
  return useQuery({
    queryKey: modelKeys.detail(model, id),
    queryFn: async ({ signal }) => {
      const endpoint = modelToEndpoint(model)
      const res = await fetch(`/api/v1/${encodeURIComponent(endpoint)}/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })
      if (!res.ok) throw new Error(`Failed to fetch ${model}/${id}`)
      const json = await res.json()
      return json.data ?? json
    },
    enabled: enabled && !!model && !!id && !!token,
    retry: 3,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10000),
  })
}

// ── All Views for a Model ─────────────────────────────────────────────

interface UseModelViewsOptions {
  model: string
  token: string
  enabled?: boolean
}

export function useModelViews({ model, token, enabled = true }: UseModelViewsOptions) {
  return useQuery({
    queryKey: ['model', model, 'views'] as const,
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/views/${encodeURIComponent(model)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })
      if (!res.ok) throw new Error(`Views fetch failed (${res.status})`)
      const json = await res.json()
      return json.data ?? []
    },
    enabled: enabled && !!model && !!token,
    staleTime: 5 * 60_000,   // Views rarely change — 5 min before refetch
    gcTime: 30 * 60_000,     // Keep in cache for 30 min (avoid re-fetching on nav)
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
  })
}

// ── Single View Definition Query ──────────────────────────────────────

interface UseViewDefinitionOptions {
  model: string
  type: 'form' | 'list' | 'kanban' | 'calendar'
  token: string
  enabled?: boolean
}

export function useViewDefinition({
  model,
  type,
  token,
  enabled = true,
}: UseViewDefinitionOptions) {
  return useQuery({
    queryKey: modelKeys.views(model, type),
    queryFn: async ({ signal }) => {
      const res = await fetch(`/api/views/${encodeURIComponent(model)}/${type}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })
      if (!res.ok) throw new Error(`Failed to fetch ${type} view for ${model}`)
      const json = await res.json()
      return json.data ?? json
    },
    enabled: enabled && !!model && !!token,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 5000),
  })
}
