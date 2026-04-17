import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { modelToEndpoint } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'

/**
 * Server action as returned by GET /api/v1/:model/actions.
 * These are DB-driven actions seeded from each module's actions directory.
 */
export interface ServerAction {
  code: string
  label: string
  confirm?: string
  multi: boolean
  states?: string[]
  stateField?: string
  domain?: any[]
  icon?: string
  sequence?: number
}

/**
 * Structured response from a server action method.
 * Server methods can return these to control frontend behavior.
 */
export interface ActionResponse {
  effect: 'notification' | 'reload' | 'redirect' | 'download' | 'wizard' | 'url' | 'close'
  // notification
  message?: string
  type?: 'success' | 'error' | 'info' | 'warning'
  // redirect
  model?: string
  id?: string
  viewType?: string
  // download / url
  url?: string
  filename?: string
  target?: string
  // wizard
  title?: string
  fields?: Record<string, any>
  onSubmit?: string
  size?: 'sm' | 'md' | 'lg'
  // i18n params for message interpolation
  messageParams?: Record<string, any>
}

/**
 * Hook that fetches server actions for a model from the API
 * and provides execution helpers with Action Response Protocol support.
 *
 * Server actions are defined in the `actions` DB table (type='server')
 * and reference static methods on model classes.
 */
export function useServerActions(
  model: string,
  token: string,
  onSuccess?: () => void,
  onActionResponse?: (response: ActionResponse, model: string, ids: string[]) => void,
  viewType?: string
) {
  const { t } = useTranslation()
  const [actions, setActions] = useState<Record<string, ServerAction>>({})
  const [loadingAction, setLoadingAction] = useState<string | null>(null)

  useEffect(() => {
    if (!model) return
    let cancelled = false

    const fetchActions = async () => {
      try {
        const endpoint = modelToEndpoint(model)
        const url = viewType
          ? `/api/v1/${endpoint}/actions?viewType=${encodeURIComponent(viewType)}`
          : `/api/v1/${endpoint}/actions`
        const response = await fetch(
          url,
          { headers: { 'Authorization': `Bearer ${token}` } }
        )
        if (response.ok) {
          const result = await response.json()
          if (!cancelled && result.data) {
            setActions(result.data)
          }
        }
      } catch (error) {
        console.error('Failed to fetch server actions:', error)
      }
    }

    fetchActions()
    return () => { cancelled = true }
  }, [model, token, viewType])

  /**
   * Handle a structured ActionResponse from the server.
   */
  const handleActionResponse = useCallback((data: any, ids: string[]) => {
    if (!data || typeof data !== 'object' || !data.effect) return false

    const response = data as ActionResponse

    switch (response.effect) {
      case 'notification': {
        const msg = response.message ? t(response.message, response.messageParams) : t('base.msg.success')
        if (response.type === 'error') toast.error(msg)
        else if (response.type === 'warning') toast.warning(msg)
        else if (response.type === 'info') toast.info(msg)
        else toast.success(msg)
        onSuccess?.()
        break
      }

      case 'reload':
        onSuccess?.()
        break

      case 'redirect':
        // Delegate to parent for navigation
        if (onActionResponse) {
          onActionResponse(response, model, ids)
        } else {
          // Fallback: use window.location
          const targetModel = response.model || model
          const url = response.id
            ? `/${targetModel}/${response.id}`
            : `/${targetModel}`
          window.location.href = url
        }
        break

      case 'download':
        if (response.url) {
          window.open(response.url, '_blank')
        }
        break

      case 'url':
        if (response.url) {
          window.open(response.url, response.target || '_blank')
        }
        break

      case 'wizard':
        // Delegate to parent to open WizardDialog
        if (onActionResponse) {
          onActionResponse(response, model, ids)
        }
        break

      case 'close':
        onSuccess?.()
        break
    }

    return true
  }, [model, onSuccess, onActionResponse, t])

  /**
   * Execute a server action by code on the given record IDs.
   */
  const executeAction = useCallback(async (
    actionCode: string,
    ids: string[],
    params?: Record<string, any>
  ) => {
    const action = actions[actionCode]
    if (!action) return

    // Confirmation dialog (translate i18n key if applicable)
    if (action.confirm && !window.confirm(t(action.confirm))) return

    setLoadingAction(actionCode)
    try {
      const endpoint = modelToEndpoint(model)
      const response = await fetch(`/api/v1/${endpoint}/action/${actionCode}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids, params }),
      })

      if (response.ok) {
        const result = await response.json()

        // Check for structured ActionResponse
        if (!handleActionResponse(result.data, ids)) {
          // No structured response — default toast + refresh
          toast.success(result.message || `${action.label} completed`)
          onSuccess?.()
        }
      } else {
        const err = await response.json()
        toast.error(err.error || `${action.label} failed`)
      }
    } catch (error) {
      console.error(`Server action ${actionCode} failed:`, error)
      toast.error(`${action.label} failed`)
    } finally {
      setLoadingAction(null)
    }
  }, [model, token, actions, onSuccess, handleActionResponse, t])

  /**
   * Check if a server action is visible for a given record based on its state restrictions.
   */
  const isActionVisible = useCallback((record: any, actionCode: string): boolean => {
    const action = actions[actionCode]
    if (!action) return false
    if (!action.states || action.states.length === 0) return true
    const stateField = action.stateField || 'status'
    const currentState = record?.[stateField]
    return action.states.includes(currentState)
  }, [actions])

  const isLoading = useCallback((actionCode: string) => {
    return loadingAction === actionCode
  }, [loadingAction])

  return { actions, executeAction, isActionVisible, isLoading }
}
