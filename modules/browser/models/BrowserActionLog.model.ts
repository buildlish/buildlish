import { BaseModel, Model } from '@buildlish/core'

/**
 * BrowserActionLog — append-only trace of every browser interaction.
 *
 * Critical for debugging non-API automations: when a portal silently
 * changes a button label, the trace shows exactly what the agent did
 * so an operator can decide whether to bust the selector cache or
 * escalate. Mirrors AiRun.steps[] in spirit but per-action.
 */
@Model({
  tableName: 'browser_action_logs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'One row per browser action (act/extract/observe/goto/screenshot) an agent executed.',
    module: 'browser',
    nameField: 'kind',
    summaryFields: ['sessionId', 'kind', 'success', 'cached', 'durationMs'],
  },
})
export class BrowserActionLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    sessionId: { type: 'uuid', required: true, reference: { table: 'browser_sessions', onDelete: 'CASCADE' } },
    runRef: { type: 'string', length: 200, help: 'AiRun id or workflow execution id this action belongs to.' },
    kind: { type: 'enum', enum: ['goto', 'act', 'extract', 'observe', 'screenshot', 'agent'], required: true },
    instruction: { type: 'text' },
    selectorUsed: { type: 'string', length: 500 },
    cached: { type: 'boolean', default: false, help: 'True when selector came from cache (no LLM call).' },
    success: { type: 'boolean', default: false },
    durationMs: { type: 'integer' },
    error: { type: 'text' },
    output: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['sessionId', 'createdAt'] },
    { columns: ['runRef'] },
  ]
}
