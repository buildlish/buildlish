import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_workflows',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class Workflow extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    tags: { type: 'jsonb' },

    // DAG definition — array of node objects
    // { id, type, name, position: {x,y}, parameters: {}, settings: { retryOnFail, maxRetries, retryDelay, continueOnFail, timeout } }
    nodes: { type: 'jsonb', required: true },

    // DAG edges — array of edge objects
    // { id, source, sourceHandle?, target, targetHandle?, label? }
    edges: { type: 'jsonb', required: true },

    // Trigger config (quick lookup)
    triggerType: {
      type: 'enum',
      enumName: 'wf_trigger_type_enum',
      enum: ['manual', 'schedule', 'webhook', 'model_event', 'mcp_tool'],
      default: 'manual',
      required: true,
    },
    triggerConfig: { type: 'jsonb' },

    // Status
    status: {
      type: 'enum',
      enumName: 'wf_status_enum',
      enum: ['draft', 'active', 'inactive', 'error'],
      default: 'draft',
      required: true,
    },

    // MCP exposure
    mcpEnabled: { type: 'boolean', default: false },
    mcpToolName: { type: 'string', length: 100 },
    mcpDescription: { type: 'text' },
    mcpInputSchema: { type: 'jsonb' },

    // Settings: { timezone, errorWorkflowId, maxExecutionTime, saveDataOnError, saveDataOnSuccess }
    settings: { type: 'jsonb' },

    // Denormalized stats
    lastExecutionId: { type: 'uuid' },
    lastExecutionStatus: { type: 'string', length: 20 },
    lastExecutedAt: { type: 'datetime' },
    executionCount: { type: 'integer', default: 0 },
    failCount: { type: 'integer', default: 0 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['status'] },
    { columns: ['triggerType'] },
    { columns: ['mcpEnabled'] },
  ]

  static actions = {
    activate: {
      label: 'Activate',
      method: 'activate',
      confirm: 'Activate this workflow and start its triggers?',
      multi: true,
    },
    deactivate: {
      label: 'Deactivate',
      method: 'deactivate',
      multi: true,
    },
    execute: {
      label: 'Execute Now',
      method: 'execute',
      confirm: 'Execute this workflow manually?',
      multi: false,
    },
  }

  static async activate(ids: string[]): Promise<{ message: string }> {
    let count = 0
    for (const id of ids) {
      await Workflow.update(id, { status: 'active' })
      count++
    }
    return { message: `${count} workflow(s) activated` }
  }

  static async deactivate(ids: string[]): Promise<{ message: string }> {
    let count = 0
    for (const id of ids) {
      await Workflow.update(id, { status: 'inactive' })
      count++
    }
    return { message: `${count} workflow(s) deactivated` }
  }

  static async execute(ids: string[]): Promise<{ message: string }> {
    // Actual execution is done by WorkflowExecutor.execute()
    // This action just queues it
    const { WorkflowExecutor } = await import('../src/WorkflowExecutor')
    const wf = await Workflow.findById(ids[0])
    if (!wf) throw new Error('Workflow not found')
    const execution = await WorkflowExecutor.execute((wf as any).id, {}, 'manual')
    return { message: `Execution started: ${execution.id}` }
  }
}
