import { useMemo } from 'react'
import { useModelSearch } from '@/hooks/useModelQuery'

/**
 * useViewData — universal data source for view renderers.
 *
 * Resolves rows from either:
 *   - `definition.data: any[]` — inline data passed by Mosaic / external
 *   - `definition.model: string` — query the model via the standard API
 *
 * Returns a uniform shape so every renderer can be one-liner-driven.
 */
export interface ViewDataState<T = any> {
  rows: T[]
  isLoading: boolean
  error: string | null
  refetch: () => void
  isInline: boolean
}

export function useViewData<T = any>(definition: any, token: string): ViewDataState<T> {
  const inlineData = useMemo<T[] | null>(() => {
    if (Array.isArray(definition?.data)) return definition.data as T[]
    return null
  }, [definition?.data])

  const isInline = inlineData != null
  const model = definition?.model

  const search = useModelSearch({
    model: model || '',
    token,
    params: { limit: definition?.limit || 50, orderBy: definition?.orderBy, domain: definition?.filters },
    enabled: !isInline && !!model,
  } as any)

  const rows = useMemo<T[]>(() => {
    if (isInline) return inlineData || []
    const d = search?.data as any
    return (d?.records || d?.data || d || []) as T[]
  }, [isInline, inlineData, search?.data])

  return {
    rows,
    isLoading: !isInline && !!search?.isLoading,
    error: !isInline && search?.error ? String((search as any).error?.message || search.error) : null,
    refetch: () => search?.refetch?.(),
    isInline,
  }
}
