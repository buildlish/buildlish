export class WorkflowTransitionError extends Error {
  statusCode = 400
  code = 'INVALID_TRANSITION'

  constructor(from: string, to: string, field: string) {
    super(`Invalid transition: ${field} cannot go from '${from}' to '${to}'`)
    this.name = 'WorkflowTransitionError'
  }
}

export class WorkflowGuardError extends Error {
  statusCode = 400
  code = 'WORKFLOW_GUARD_FAILED'

  constructor(guard: string, from: string, to: string) {
    super(`Workflow guard '${guard}' prevented transition from '${from}' to '${to}'`)
    this.name = 'WorkflowGuardError'
  }
}
