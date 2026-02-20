import { TenantContext } from '../database/tenant'
import { AccessDeniedError } from '../security/errors'
import { WorkflowTransitionError, WorkflowGuardError } from './errors'

export interface WorkflowTransition {
  from: string | string[]
  to: string
  label?: string
  groups?: string[]
  guard?: string
}

export interface WorkflowDefinition {
  field: string
  states: Record<string, { label: string; sequence?: number; color?: string }>
  transitions: WorkflowTransition[]
  onTransition?: string
}

export class WorkflowEngine {
  /**
   * Validate that a state transition is allowed.
   * Returns the matching transition or throws.
   */
  static async validate(
    modelClass: any,
    workflow: WorkflowDefinition,
    currentState: string,
    newState: string,
    record: any
  ): Promise<WorkflowTransition> {
    // Find a matching transition
    const transition = workflow.transitions.find(t => {
      const fromStates = Array.isArray(t.from) ? t.from : [t.from]
      return (fromStates.includes(currentState) || fromStates.includes('*')) && t.to === newState
    })

    if (!transition) {
      throw new WorkflowTransitionError(currentState, newState, workflow.field)
    }

    // Check group permissions
    if (transition.groups && transition.groups.length > 0) {
      const tenant = TenantContext.getCurrentTenant()
      const userGroups: string[] = tenant?.groups || []
      const hasGroup = transition.groups.some(g => userGroups.includes(g))

      // Superuser bypass
      const permissions = tenant?.permissions || []
      const isSuperuser = permissions.includes('*:*') || permissions.includes('system:admin')

      if (!hasGroup && !isSuperuser) {
        throw new AccessDeniedError(
          `Transition from '${currentState}' to '${newState}' requires group: ${transition.groups.join(' or ')}`
        )
      }
    }

    // Execute guard method if defined
    if (transition.guard) {
      const guardMethod = modelClass[transition.guard]
      if (typeof guardMethod === 'function') {
        const allowed = await guardMethod.call(modelClass, record, transition)
        if (!allowed) {
          throw new WorkflowGuardError(transition.guard, currentState, newState)
        }
      }
    }

    return transition
  }

  /**
   * Execute post-transition logic (call onTransition method if defined).
   */
  static async executePostTransition(
    modelClass: any,
    workflow: WorkflowDefinition,
    transition: WorkflowTransition,
    record: any
  ): Promise<void> {
    if (!workflow.onTransition) return

    const method = modelClass[workflow.onTransition]
    if (typeof method === 'function') {
      await method.call(modelClass, record, transition)
    }
  }

  /**
   * Get available transitions from the current state for the current user.
   */
  static getAvailableTransitions(
    workflow: WorkflowDefinition,
    currentState: string,
    userGroups: string[]
  ): WorkflowTransition[] {
    return workflow.transitions.filter(t => {
      const fromStates = Array.isArray(t.from) ? t.from : [t.from]
      if (!fromStates.includes(currentState) && !fromStates.includes('*')) {
        return false
      }

      // Check group permissions
      if (t.groups && t.groups.length > 0) {
        return t.groups.some(g => userGroups.includes(g))
      }

      return true
    })
  }
}
