import { useRef, useCallback } from 'react'
import { apiFetch } from '../lib/api'
import { modelToEndpoint } from '../lib/utils'

/**
 * Hook for calling the onchange API when form fields change.
 * Debounces to avoid rapid API calls during typing.
 */
export function useOnchange(model: string) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const triggerOnchange = useCallback(
    (record: Record<string, any>, changes: Record<string, any>): Promise<Record<string, any>> => {
      return new Promise((resolve, reject) => {
        if (timerRef.current) clearTimeout(timerRef.current)

        timerRef.current = setTimeout(async () => {
          try {
            const endpoint = modelToEndpoint(model)
            const res = await apiFetch<any>(`/api/v1/${endpoint}/onchange`, {
              method: 'POST',
              body: JSON.stringify({ record, changes }),
            })
            resolve(res.values || res.data?.values || {})
          } catch (err) {
            // Onchange errors are non-fatal — just resolve empty
            resolve({})
          }
        }, 300)
      })
    },
    [model]
  )

  return { triggerOnchange }
}
