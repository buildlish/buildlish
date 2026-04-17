import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_executions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class WorkflowExecution extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workflowId: {
      type: 'uuid',
      required: true,
      reference: { table: 'workflow_workflows', field: 'id', onDelete: 'CASCADE' },
    },

    status: {
      type: 'enum',
      enumName: 'wf_exec_status_enum',
      enum: ['pending', 'running', 'success', 'failed', 'cancelled', 'waiting'],
      default: 'pending',
      required: true,
    },

    triggeredBy: {
      type: 'enum',
      enumName: 'wf_triggered_by_enum',
      enum: ['manual', 'schedule', 'webhook', 'model_event', 'mcp_tool', 'sub_workflow', 'retry'],
      required: true,
    },
    triggeredByUserId: { type: 'uuid' },

    // Input/output
    inputData: { type: 'jsonb' },
    outputData: { type: 'jsonb' },

    // Timing
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    duration: { type: 'integer' },

    // Error
    errorMessage: { type: 'text' },
    errorNodeId: { type: 'string', length: 100 },

    // Snapshot of workflow at execution time (for replay)
    workflowSnapshot: { type: 'jsonb' },

    // Wait/resume
    waitingNodeId: { type: 'string', length: 100 },
    waitUntil: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['workflowId', 'created_at'], name: 'idx_wf_exec_workflow_time' },
    { columns: ['status'] },
    { columns: ['waitUntil'], name: 'idx_wf_exec_waiting' },
  ]

  static actions = {
    cancel: {
      label: 'Cancel',
      method: 'cancel_execution',
      confirm: 'Cancel this execution?',
      multi: true,
      states: ['pending', 'running', 'waiting'],
    },
    retry: {
      label: 'Retry',
      method: 'retry_execution',
      confirm: 'Retry this failed execution?',
      multi: false,
      states: ['failed'],
    },
  }

  static async cancel_execution(ids: string[]): Promise<{ message: string }> {
    let count = 0
    for (const id of ids) {
      const exec = await WorkflowExecution.findById(id) as any
      if (exec && ['pending', 'running', 'waiting'].includes(exec.status)) {
        await WorkflowExecution.update(id, {
          status: 'cancelled',
          completedAt: new Date().toISOString(),
        })
        count++
      }
    }
    return { message: `${count} execution(s) cancelled` }
  }

  static async retry_execution(ids: string[]): Promise<{ message: string }> {
    const exec = await WorkflowExecution.findById(ids[0]) as any
    if (!exec || exec.status !== 'failed') throw new Error('Can only retry failed executions')

    const { WorkflowExecutor } = await import('../src/WorkflowExecutor')
    const newExec = await WorkflowExecutor.execute(exec.workflowId, exec.inputData || {}, 'retry')
    return { message: `Retry started: ${newExec.id}` }
  }
}
