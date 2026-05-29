import { BaseModel, Model } from '@buildlish/core'

/**
 * IntegrationFlow — one reverse-engineered HTTP flow against an
 * external web app.
 *
 * Distinct from `base.Integration`, which models a provider connector
 * (OAuth2 app, REST API key, webhook source). A Flow is a sequence of
 * concrete HTTP requests captured from a real browser session, replayed
 * by Buildlish to produce a useful result.
 *
 * Example flows: "Download monthly Stripe invoices", "Pull new Trello
 * cards from the Marketing board". Each is composed of one or more
 * IntegrationFlowSteps threaded together via response extracts; can be
 * run on demand or on a cron schedule.
 *
 * Lifecycle:
 *   draft     — being assembled from a HAR capture
 *   active    — ready to run, healthy
 *   broken    — last run failed irrecoverably
 *   drift     — last run failed in a way that suggests the upstream
 *               changed (4xx where 2xx used to come back, etc.). Sticks
 *               around so the operator can investigate vs. ignore.
 */
@Model({
  tableName: 'integration_flows',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description:
      'A reverse-engineered HTTP flow against an external web app. Built from a captured browser session (HAR file). Composable, schedulable, observable.',
    module: 'integrations',
    nameField: 'name',
    summaryFields: ['name', 'status', 'host', 'lastRunAt', 'scheduleCron'],
  },
})
export class IntegrationFlow extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 100, help: 'Stable identifier used in workflow triggers' },
    description: { type: 'text' },

    // The target site — pulled from the HAR's first request host. Used
    // as a coarse filter in lists and to scope auth bundles.
    host: { type: 'string', length: 200 },

    // ── Status ──
    status: {
      type: 'enum',
      enumName: 'integration_status_enum',
      enum: ['draft', 'active', 'broken', 'drift'],
      default: 'draft',
    },

    // ── Origin ──
    // The HAR this integration was generated from. Kept as audit trail
    // so we can re-analyse later when the analyser improves.
    capturedHarId: { type: 'uuid', reference: { table: 'captured_hars', field: 'id', onDelete: 'SET NULL' } },

    // The step in the flow that produces the "result" the user wanted.
    // Steps before it are dependencies; steps after are ignored on run.
    targetStepId: { type: 'uuid' },

    // ── Schedule ──
    // Standard 5-field cron. Null = manual-only. Picked up by the
    // existing cron module's scheduler if installed.
    scheduleCron: { type: 'string', length: 50 },
    timezone: { type: 'string', length: 50, default: 'UTC' },

    // ── Auth ──
    // Cookie jar + session tokens captured at HAR time. Refresh strategy
    // (re-login flow) lives as another Integration referenced here.
    authBundle: { type: 'jsonb' },
    refreshFlowId: { type: 'uuid', reference: { table: 'integration_flows', field: 'id', onDelete: 'SET NULL' } },

    // ── Health ──
    lastRunAt: { type: 'timestamptz' },
    lastRunStatus: {
      type: 'enum',
      enumName: 'integration_last_run_enum',
      enum: ['success', 'failed', 'never'],
      default: 'never',
    },
    consecutiveFailures: { type: 'integer', default: 0 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['status'] },
    { columns: ['host'] },
    { columns: ['scheduleCron'] },
    { columns: ['lastRunAt'] },
  ]

  static relations = {
    capturedHar: { type: 'belongsTo', model: 'CapturedHar', foreignKey: 'capturedHarId' },
    steps: { type: 'hasMany', model: 'IntegrationFlowStep', foreignKey: 'integrationFlowId' },
    runs: { type: 'hasMany', model: 'IntegrationFlowRun', foreignKey: 'integrationFlowId' },
  }
}
