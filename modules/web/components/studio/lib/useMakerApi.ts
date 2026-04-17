import { useCallback } from 'react'
import { useToken } from '@/core/AppContext'
import { toast } from 'sonner'

export function useMakerApi() {
  const token = useToken() || ''

  const headers = useCallback(() => ({
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }), [token])

  const makerFetch = useCallback(async (path: string, options: RequestInit = {}) => {
    const res = await fetch(`/api/maker${path}`, {
      ...options,
      headers: { ...headers(), ...(options.headers || {}) },
    })
    const data = await res.json()
    if (!res.ok) throw new Error(data.error || `Request failed: ${res.status}`)
    return data
  }, [headers])

  const customizeView = useCallback(async (viewId: string, operations: any[]) => {
    return makerFetch(`/views/${viewId}/customize`, {
      method: 'POST',
      body: JSON.stringify({ operations }),
    })
  }, [makerFetch])

  const createField = useCallback(async (payload: Record<string, any>) => {
    return makerFetch('/fields', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }, [makerFetch])

  const getSchemaInfo = useCallback(async () => {
    return makerFetch('/schema-info')
  }, [makerFetch])

  const getModelViews = useCallback(async (model: string) => {
    return makerFetch(`/views/${model}`)
  }, [makerFetch])

  const invalidateCache = useCallback(async () => {
    return makerFetch('/invalidate-cache', { method: 'POST' }).catch(() => {})
  }, [makerFetch])

  const createAutomation = useCallback(async (payload: Record<string, any>) => {
    return makerFetch('/automations', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }, [makerFetch])

  return { makerFetch, customizeView, createField, getSchemaInfo, getModelViews, invalidateCache, createAutomation, headers: headers() }
}
