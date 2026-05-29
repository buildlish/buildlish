import { BaseModel, Model } from '@buildlish/core'

/**
 * IntegrationFlowRun — one execution of an IntegrationFlow.
 *
 * Each run captures status, the input variables it was called with, a
 * per-step result trail (status, latency, response excerpt, extracted
 * values), and the final "result" produced by the target step.
 *
 * Rows are append-only — never updated after they're written — so the
 * audit log is trustworthy. Pruning is owned by a retention policy
 * (TBD) rather than per-row deletes.
 */
@Model({
  tableName: 'integration_flow_runs',
  timestamps: true,
  softDelete: false,
  audit: false, // append-only — no need to double-audit
  multiTenant: false,
  ai: {
    description:
      'A single execution of an IntegrationFlow. Carries the inputs, the per-step trace, and the final result. Append-only audit log.',
    module: 'integrations',
    nameField: 'id',
    summaryFields: ['integrationFlowId', 'status', 'startedAt', 'durationMs'],
  },
})
export class IntegrationFlowRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    integrationFlowId: {
      type: 'uuid',
      required: true,
      reference: { table: 'integration_flows', field: 'id', onDelete: 'CASCADE' },
    },

    // ── Execution ──
    status: {
      type: 'enum',
      enumName: 'integration_flow_run_status_enum',
      enum: ['pending', 'running', 'success', 'failed', 'cancelled'],
      default: 'pending',
    },
    trigger: {
      type: 'enum',
      enumName: 'integration_flow_run_trigger_enum',
      enum: ['manual', 'schedule', 'workflow', 'api'],
      default: 'manual',
    },

    startedAt: { type: 'timestamptz' },
    finishedAt: { type: 'timestamptz' },
    durationMs: { type: 'integer' },

    // ── Inputs ──
    // Whatever the caller passed in (placeholders the flow's
    // steps interpolate via {{input.foo}}).
    input: { type: 'jsonb' },

    // ── Trace ──
    // Array of { stepId, code, status, statusCode, durationMs,
    //            requestUrl, responseExcerpt, extracted, error }.
    // Kept on the run row (not a separate table) because runs are
    // typically <50 steps and we always want the full trace together.
    stepResults: { type: 'jsonb' },

    // ── Result ──
    // The target step's response body, or whatever the flow
    // declares as its "output". The caller of runFlow() reads
    // this field.
    result: { type: 'jsonb' },

    // ── Error ──
    errorMessage: { type: 'text' },
    failedStepId: { type: 'uuid' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['integrationFlowId'] },
    { columns: ['integrationFlowId', 'startedAt'] },
    { columns: ['status'] },
  ]

  static relations = {
    flow: { type: 'belongsTo', model: 'IntegrationFlow', foreignKey: 'integrationFlowId' },
  }
}
