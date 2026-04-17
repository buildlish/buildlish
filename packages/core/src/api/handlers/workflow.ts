import { Request } from 'express'
import { BaseModel } from '../../model/BaseModel'
import { WorkflowEngine } from '../../workflow/WorkflowEngine'
import { TenantContext } from '../../database/tenant'
import { ApiValidationError } from '../../security/errors'

/**
 * Get workflow definition + available transitions for a record.
 * GET /api/v1/:model/workflow/:id
 */
export async function handleGetWorkflow(modelClass: typeof BaseModel, req: Request) {
  const workflow = (modelClass as any).workflow
  if (!workflow) {
    return { success: true, data: null }
  }

  const { id } = req.params
  if (!id) {
    throw new ApiValidationError('Record ID is required')
  }

  const record = await modelClass.findById<any>(id)
  if (!record) {
    throw new ApiValidationError('Record not found')
  }

  const currentState = record[workflow.field]
  const tenant = TenantContext.getCurrentTenant()
  const userGroups: string[] = tenant?.groups || []
  const permissions = tenant?.permissions || []
  const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

  // Get available transitions — superusers see all transitions
  const availableTransitions = isSuperuser
    ? workflow.transitions.filter((t: any) => {
        const fromStates = Array.isArray(t.from) ? t.from : [t.from]
        return fromStates.includes(currentState) || fromStates.includes('*')
      })
    : WorkflowEngine.getAvailableTransitions(workflow, currentState, userGroups)

  return {
    success: true,
    data: {
      field: workflow.field,
      currentState,
      states: workflow.states,
      transitions: availableTransitions,
    },
  }
}
