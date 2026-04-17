import { useState, useEffect } from 'react'
import type { DynamicTabDefinition } from '@/types/view.types'

export interface DynamicTab {
  id: string
  label: string
  record: Record<string, any>
}

interface UseDynamicTabsResult {
  tabs: DynamicTab[]
  loading: boolean
}

/**
 * Fetches records from a source model and returns them as tab descriptors.
 * Used by FormView to render dynamic tabs from related model data.
 */
export function useDynamicTabs(
  config: DynamicTabDefinition | undefined,
  token: string
): UseDynamicTabsResult {
  const [tabs, setTabs] = useState<DynamicTab[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!config?.sourceModel) {
      setTabs([])
      return
    }

    let cancelled = false
    const fetchTabs = async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams({ limit: '100' })
        if (config.orderBy) params.set('orderBy', config.orderBy)
        if (config.domain) params.set('domain', JSON.stringify(config.domain))

        const resp = await fetch(
          `/api/data/${config.sourceModel}?${params.toString()}`,
          { headers: { 'Authorization': `Bearer ${token}` } }
        )

        if (resp.ok && !cancelled) {
          const result = await resp.json()
          const records = result.data || []
          setTabs(
            records.map((r: Record<string, any>) => ({
              id: String(r.id),
              label: String(r[config.displayField] || r.name || r.id),
              record: r,
            }))
          )
        }
      } catch {
        if (!cancelled) setTabs([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchTabs()
    return () => { cancelled = true }
  }, [config?.sourceModel, config?.displayField, config?.orderBy, token])

  return { tabs, loading }
}
