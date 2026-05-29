import { BaseModel, Model } from '@buildlish/core'

/**
 * AiRun — the audit trail for every agent invocation (P5).
 *
 * Every invocation (direct API call, policy fire, yahya message)
 * lands here with the resolved identity, the tools that were
 * actually invoked (and their results), tokens used, cost, and the
 * trigger that started it. This is the SOC2 / incident-replay
 * evidence — read-only after creation.
 *
 * Append-only on purpose. If a run is cancelled or rolled back,
 * record that as a status update, never as a deletion.
 */
@Model({
  tableName: 'ai_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Audit log of every agent invocation: trigger, identity, tools called, tokens, status.',
    module: 'ai',
    nameField: 'id',
    summaryFields: ['agentCode', 'status', 'triggerType', 'runAsUserId', 'tokensUsed', 'createdAt'],
  },
})
export class AiRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    agentCode: { type: 'string', length: 100 },
    skillCode: { type: 'string', length: 100, help: 'Filled when the run was a direct skill call rather than a full agent.' },

    triggerType: {
      type: 'enum',
      enum: ['api', 'policy', 'yahya_message', 'cron', 'composer', 'mcp_tool'],
      required: true,
    },
    triggerRef: { type: 'string', length: 200, help: 'Stable identifier of what triggered this run (policy code, yahya_messages.id, etc.)' },
    policyId: { type: 'uuid', reference: { table: 'ai_policies', onDelete: 'SET NULL' } },

    /** When the run was spawned by another run (sub-agent fan-out or
     *  orchestrator dispatch), this points at the parent. Lets the UI
     *  draw a tree and lets analytics group multi-agent flows. */
    parentRunId: { type: 'uuid' },
    /** Which orchestration role this run played, when applicable
     *  (planner / specialist / merger / subagent). */
    role: { type: 'string', length: 50 },

    // Resolved identity (the user the agent actually runs as).
    runAsUserId: { type: 'uuid' },

    // Inputs/outputs are captured for replay; sensitive fields may be
    // redacted by the harness before storage.
    input: { type: 'jsonb' },
    output: { type: 'jsonb' },

    // Append-only step log: [{ at, kind: 'llm'|'tool'|'gate', tool?, ok, tokensIn, tokensOut, ms }]
    steps: { type: 'jsonb' },

    status: {
      type: 'enum',
      enum: ['pending_approval', 'running', 'succeeded', 'failed', 'cancelled', 'budget_exceeded', 'denied'],
      default: 'running',
      required: true,
    },
    failureReason: { type: 'text' },

    tokensUsed: { type: 'integer', default: 0 },
    toolCallsMade: { type: 'integer', default: 0 },
    walltimeMs: { type: 'integer' },
    estCostUsd: { type: 'decimal' },

    startedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    finishedAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['agentCode', 'status'] },
    { columns: ['triggerType', 'triggerRef'] },
    { columns: ['policyId'] },
    { columns: ['parentRunId'] },
    { columns: ['runAsUserId'] },
    { columns: ['startedAt'] },
  ]
}
