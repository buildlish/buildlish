import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'

/**
 * Action as stored in the DB `actions` table.
 * Views don't hardcode actions — they come from the Action model,
 * bound to a model + view type.
 */
export interface RecordAction {
  id: string
  name: string
  code: string
  type: string
  url: string
  method?: string
  icon?: string
  sequence?: number
  domain?: any[]          // e.g. [['status','=','available'], ['isSystem','=',false]]
  options?: {
    variant?: 'default' | 'outline' | 'secondary' | 'destructive' | 'ghost'
    confirm?: string
    [key: string]: any
  }
  binding: string
  bindingModel: string
  bindingViewTypes?: string[]
}

/**
 * Checks a single domain condition against a record.
 * Domain format: [field, operator, value]
 */
function checkDomainCondition(record: any, condition: any[]): boolean {
  if (!Array.isArray(condition) || condition.length < 3) return true
  const [field, operator, value] = condition
  const fieldValue = record[field]
  const op = String(operator).toLowerCase()
  switch (op) {
    case '=': return fieldValue === value
    case '!=': return fieldValue !== value
    case 'in': return Array.isArray(value) && value.includes(fieldValue)
    case 'not in': return Array.isArray(value) && !value.includes(fieldValue)
    case '>': return fieldValue > value
    case '<': return fieldValue < value
    case '>=': return fieldValue >= value
    case '<=': return fieldValue <= value
    default: return true
  }
}

/**
 * Check if an action is visible for a given record based on its domain conditions.
 * All conditions must match (AND logic).
 */
export function isActionVisible(record: any, action: RecordAction): boolean {
  if (!action.domain || !Array.isArray(action.domain) || action.domain.length === 0) return true
  return action.domain.every(cond => checkDomainCondition(record, cond))
}

/**
 * Hook that fetches bound actions from the Action model and provides
 * execution + visibility helpers. Used by ListView, KanbanView, FormView, etc.
 */
export function useRecordActions(model: string, viewType: string, token: string, onSuccess?: () => void) {
  const [actions, setActions] = useState<RecordAction[]>([])
  const [loadingAction, setLoadingAction] = useState<string | null>(null)

  useEffect(() => {
    if (!model) return
    let cancelled = false

    const fetchActions = async () => {
      try {
        const response = await fetch(
          `http://localhost:3000/api/actions/${model}?viewType=${viewType}`,
          { headers: { 'Authorization': `Bearer ${token}` } }
        )
        if (response.ok) {
          const result = await response.json()
          if (!cancelled) setActions(result.data || [])
        }
      } catch (error) {
        console.error('Failed to fetch actions:', error)
      }
    }

    fetchActions()
    return () => { cancelled = true }
  }, [model, viewType, token])

  const executeAction = useCallback(async (record: any, action: RecordAction) => {
    const loadingKey = `${record.id}-${action.code}`
    setLoadingAction(loadingKey)
    try {
      const endpoint = action.url.replace(
        /\{(\w+)\}/g,
        (_: string, field: string) => record[field] ?? ''
      )
      const response = await fetch(`http://localhost:3000${endpoint}`, {
        method: action.method || 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
      })
      if (response.ok) {
        const result = await response.json()
        toast.success(result.message || `${action.name} successful`)
        onSuccess?.()
      } else {
        const err = await response.json()
        toast.error(err.error || `${action.name} failed`)
      }
    } catch (error) {
      console.error(`Action ${action.code} failed:`, error)
      toast.error(`${action.name} failed`)
    } finally {
      setLoadingAction(null)
    }
  }, [token, onSuccess])

  const isLoading = useCallback((recordId: string, actionCode: string) => {
    return loadingAction === `${recordId}-${actionCode}`
  }, [loadingAction])

  return { actions, executeAction, isLoading, isActionVisible }
}
