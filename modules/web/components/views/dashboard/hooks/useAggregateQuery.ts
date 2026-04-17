import { useState, useEffect } from 'react'
import { modelToEndpoint } from '@/lib/utils'
import type { MeasureDefinition } from '@/types/view.types'
import type { Domain } from '@/lib/domain'

interface AggregateQueryOptions {
  model: string
  measures: MeasureDefinition[]
  groupBy?: string[]
  domain?: Domain
  limit?: number
  orderBy?: string
  token: string
  refreshKey?: number
}

interface AggregateResult {
  rows: Record<string, any>[]
  total?: Record<string, any>
}

export function useAggregateQuery(options: AggregateQueryOptions) {
  const [data, setData] = useState<AggregateResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const endpoint = modelToEndpoint(options.model)

    const fetchData = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/v1/${endpoint}/aggregate`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${options.token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            measures: options.measures,
            groupBy: options.groupBy,
            domain: options.domain,
            limit: options.limit,
            orderBy: options.orderBy,
          }),
        })
        if (!res.ok) throw new Error(`Aggregate failed: ${res.statusText}`)
        const json = await res.json()
        if (!cancelled) setData(json.data)
      } catch (err: any) {
        if (!cancelled) setError(err.message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchData()
    return () => { cancelled = true }
  }, [
    options.model,
    JSON.stringify(options.measures),
    JSON.stringify(options.groupBy),
    JSON.stringify(options.domain),
    options.limit,
    options.orderBy,
    options.token,
    options.refreshKey,
  ])

  return { data, loading, error }
}
