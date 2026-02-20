import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { TenantContext } from '../../database/tenant'
import { ApiValidationError } from '../../security/errors'

/**
 * Execute a server action on a model.
 * POST /api/v1/:model/action/:method
 * Body: { ids: string[], params?: Record<string, any> }
 */
export async function handleAction(modelClass: typeof BaseModel, req: Request) {
  const actionName = req.params.method
  const { ids, params } = req.body || {}

  if (!actionName) {
    throw new ApiValidationError('Action name is required')
  }

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiValidationError('ids must be a non-empty array')
  }

  const result = await modelClass.executeAction(actionName, ids, params)

  return {
    success: true,
    data: result,
  }
}

/**
 * List available server actions for a model, filtered by user's groups.
 * GET /api/v1/:model/actions
 */
export async function handleListActions(modelClass: typeof BaseModel) {
  const actions = modelClass.actions || {}
  const tenant = TenantContext.getCurrentTenant()
  const userGroups: string[] = tenant?.groups || []
  const permissions = tenant?.permissions || []
  const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

  // Filter by user's groups
  const available: Record<string, any> = {}
  for (const [name, def] of Object.entries(actions)) {
    if (def.groups && def.groups.length > 0 && !isSuperuser) {
      if (!def.groups.some(g => userGroups.includes(g))) continue
    }
    available[name] = {
      label: def.label,
      confirm: def.confirm,
      multi: def.multi ?? false,
      states: def.states,
    }
  }

  return {
    success: true,
    data: available,
  }
}
