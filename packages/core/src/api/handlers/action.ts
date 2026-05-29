import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { ModelRegistry } from '../../model/registry'
import { TenantContext } from '../../database/tenant'
import { ApiValidationError, AccessDeniedError } from '../../security/errors'
import { RemoteService } from '../../service/RemoteService'

/**
 * Resolve the Action model from registry.
 * Returns null if the actions table hasn't been created yet.
 */
function getActionModel(): typeof BaseModel | null {
  return ModelRegistry.getAllModels().get('actions') || null
}

/**
 * Get the model identifier used in Action records.
 * Tries PascalCase class name first, then table name.
 */
function getModelIdentifiers(modelClass: typeof BaseModel): string[] {
  const tableName = modelClass.getTableName()
  const className = modelClass.name
  // Return unique identifiers to match against
  const ids = [tableName]
  if (className && className !== tableName) ids.push(className)
  return ids
}

/**
 * Check if user has one of the required groups.
 */
function checkGroups(groups: string[] | null | undefined): boolean {
  if (!groups || groups.length === 0) return true

  const tenant = TenantContext.getCurrentTenant()
  const userGroups: string[] = tenant?.groups || []
  const permissions = tenant?.permissions || []
  const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

  if (isSuperuser) return true
  return groups.some(g => userGroups.includes(g))
}

/**
 * Execute a server action on a model.
 * POST /api/v1/:model/action/:method
 * Body: { ids: string[], params?: Record<string, any> }
 *
 * Looks up the action from the DB `actions` table by code,
 * then dynamically dispatches to the model's static method.
 * Falls back to legacy static actions for backward compatibility.
 */
export async function handleAction(modelClass: typeof BaseModel, req: Request) {
  const actionCode = req.params.method
  const { ids, params } = req.body || {}

  if (!actionCode) {
    throw new ApiValidationError('Action code is required')
  }

  if (!Array.isArray(ids) || ids.length === 0) {
    throw new ApiValidationError('ids must be a non-empty array')
  }

  // 1. Try DB-driven action lookup
  const ActionModel = getActionModel()
  if (ActionModel) {
    const modelIds = getModelIdentifiers(modelClass)

    // Find action by code + matching model
    let actionRecord: any = null
    for (const modelId of modelIds) {
      const results: any[] = await ActionModel.findAll({
        where: { code: actionCode, model: modelId, isActive: true },
        limit: 1,
      })
      if (results.length > 0) {
        actionRecord = results[0]
        break
      }
    }

    if (actionRecord) {
      // Check group permissions
      if (!checkGroups(actionRecord.groups)) {
        throw new AccessDeniedError(
          `Action '${actionCode}' requires group: ${(actionRecord.groups || []).join(' or ')}`
        )
      }

      // Check state restrictions
      if (actionRecord.states && actionRecord.states.length > 0 && actionRecord.stateField) {
        // Validate each record's state
        for (const id of ids) {
          const record = await modelClass.findById<any>(id)
          if (record) {
            const currentState = record[actionRecord.stateField]
            if (!actionRecord.states.includes(currentState)) {
              throw new ApiValidationError(
                `Action '${actionCode}' not allowed in state '${currentState}'. Allowed: ${actionRecord.states.join(', ')}`
              )
            }
          }
        }
      }

      // Remote dispatch: action is implemented by a foreign-language service
      // (Python, Go, etc.) registered in ServiceRegistry. Forward the call —
      // RemoteService handles tenant/user propagation, internal-secret auth,
      // tracing, circuit breaking. The remote endpoint mirrors the same REST
      // contract (POST /api/v1/:model/action/:code) so TS and non-TS modules
      // are call-site identical.
      if (actionRecord.serviceCode) {
        const tableName = modelClass.getTableName()
        const remoteResult = await RemoteService.json<{ success: boolean; data?: any; error?: string }>(
          actionRecord.serviceCode,
          'POST',
          `/api/v1/${tableName}/action/${actionCode}`,
          { ids, params },
        )
        // The remote service returns the canonical envelope already — pass
        // through unchanged so effects (notification/wizard/redirect) work.
        return remoteResult
      }

      // Resolve method name from action record
      const methodName = actionRecord.method
      if (!methodName) {
        throw new ApiValidationError(`Action '${actionCode}' has no method defined`)
      }

      const result = await modelClass.callMethod(methodName, ids, params)

      return {
        success: true,
        data: result,
      }
    }
  }

  // 2. Fallback: legacy static actions (backward compatibility)
  const legacyActions = modelClass.actions || {}
  if (legacyActions[actionCode]) {
    const result = await modelClass.executeAction(actionCode, ids, params)
    return {
      success: true,
      data: result,
    }
  }

  // 3. Fallback: direct method dispatch (for wizard onSubmit handlers and other methods
  //    that aren't registered as DB actions but are valid static methods on the model)
  if (typeof (modelClass as any)[actionCode] === 'function') {
    const result = await modelClass.callMethod(actionCode, ids, params)
    return {
      success: true,
      data: result,
    }
  }

  throw new ApiValidationError(`Unknown action: ${actionCode}`)
}

/**
 * List available server actions for a model, filtered by user's groups and view type.
 * GET /api/v1/:model/actions?viewType=list
 *
 * Queries the DB `actions` table for server actions bound to this model,
 * then merges in legacy static actions for backward compatibility.
 * When `viewType` is provided, only returns actions whose `bindingViewTypes`
 * includes that view type (or actions with no `bindingViewTypes` restriction).
 */
export async function handleListActions(modelClass: typeof BaseModel, req?: Request) {
  const viewType = req?.query?.viewType as string | undefined
  const tenant = TenantContext.getCurrentTenant()
  const userGroups: string[] = tenant?.groups || []
  const permissions = tenant?.permissions || []
  const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

  const available: Record<string, any> = {}

  // 1. DB-driven actions
  const ActionModel = getActionModel()
  if (ActionModel) {
    const modelIds = getModelIdentifiers(modelClass)

    for (const modelId of modelIds) {
      try {
        const actions: any[] = await ActionModel.findAll({
          where: { model: modelId, type: 'server', isActive: true },
          orderBy: ['sequence'],
        })

        for (const action of actions) {
          // Filter by groups
          if (action.groups && action.groups.length > 0 && !isSuperuser) {
            if (!action.groups.some((g: string) => userGroups.includes(g))) continue
          }

          // Filter by view type — if action specifies bindingViewTypes, only show in those views
          if (viewType && action.bindingViewTypes && Array.isArray(action.bindingViewTypes) && action.bindingViewTypes.length > 0) {
            if (!action.bindingViewTypes.includes(viewType)) continue
          }

          available[action.code] = {
            label: action.name,
            confirm: action.confirm,
            multi: action.multi ?? false,
            states: action.states,
            stateField: action.stateField,
            domain: action.domain,
            icon: action.icon,
            sequence: action.sequence,
          }
        }
      } catch {
        // Actions table may not exist yet during startup
      }
    }
  }

  // 2. Merge legacy static actions (backward compatibility, lower priority)
  const legacyActions = modelClass.actions || {}
  for (const [name, def] of Object.entries(legacyActions)) {
    // Don't overwrite DB-driven actions
    if (available[name]) continue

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
