import { useState, useEffect, useRef } from 'react'
import { apiFetch } from '../lib/api'
import { modelToEndpoint } from '../lib/utils'
import type { ViewDefinition } from '../types/view.types'

// Module-level cache: key = "model:type" → definition
const viewDefCache = new Map<string, ViewDefinition>()

export function useViewDefinition(model: string, viewType: string) {
  const [definition, setDefinition] = useState<ViewDefinition | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!model) return

    const cacheKey = `${model}:${viewType}`
    const cached = viewDefCache.get(cacheKey)
    if (cached) {
      setDefinition(cached)
      setLoading(false)
      setError(null)
      return
    }

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    const endpoint = modelToEndpoint(model)

    apiFetch<any>(`/api/views/${endpoint}/${viewType}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return
        const def = res.data || res
        viewDefCache.set(cacheKey, def)
        setDefinition(def)
        setError(null)
      })
      .catch((err) => {
        if (controller.signal.aborted) return
        setError(err.message || 'Failed to load view')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [model, viewType])

  return { definition, loading, error }
}

/** Clear all cached view definitions */
export function clearViewDefCache() {
  viewDefCache.clear()
}
