import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'workflow_node_executions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class WorkflowNodeExecution extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    executionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'workflow_executions', field: 'id', onDelete: 'CASCADE' },
    },

    nodeId: { type: 'string', required: true, length: 100 },
    nodeName: { type: 'string', length: 200 },
    nodeType: { type: 'string', required: true, length: 100 },

    status: {
      type: 'enum',
      enumName: 'wf_node_exec_status_enum',
      enum: ['pending', 'running', 'success', 'failed', 'skipped'],
      default: 'pending',
      required: true,
    },

    inputData: { type: 'jsonb' },
    outputData: { type: 'jsonb' },

    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    duration: { type: 'integer' },

    errorMessage: { type: 'text' },

    attempt: { type: 'integer', default: 1 },
    maxAttempts: { type: 'integer', default: 1 },
  }

  static indexes = [
    { columns: ['executionId', 'nodeId'], name: 'idx_wf_node_exec_lookup' },
    { columns: ['executionId'] },
  ]
}
