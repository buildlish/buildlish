import { BaseModel, Model } from '@buildlish/core'

/**
 * UsageRecord — a single metering event emitted by the orchestrator or
 * by tenant runtimes. The billing service rolls these up at period close
 * into a usage-based invoice line item.
 *
 * Append-only; no soft delete. Keep these rows forever (or per retention
 * policy) so historical bills can be reproduced exactly.
 *
 * `metric` is open-ended so new metered things (AI tokens, storage GB,
 * webhook deliveries, ai_request) can be added without a schema migration.
 */
@Model({
  tableName: 'platform_usage_records',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: true,
})
export class UsageRecord extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    environmentId: {
      type: 'uuid',
      reference: { table: 'platform_environments', field: 'id', onDelete: 'SET NULL' },
    },

    metric: {
      type: 'string', required: true, length: 80,
      help: 'e.g. "compute_seconds", "storage_gb_hours", "ai_tokens", "active_users", "deployments".',
    },
    quantity: { type: 'decimal', precision: 18, scale: 6, required: true },
    unit:     { type: 'string', length: 40, help: "Display unit, e.g. 'sec', 'GB·h', 'tokens'." },

    periodStart: { type: 'timestamptz', required: true },
    periodEnd:   { type: 'timestamptz', required: true },

    idempotencyKey: {
      type: 'string', length: 120,
      help: 'Optional dedupe key so re-emitting the same metric event from a runtime restart does not double-bill.',
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['metric'] },
    { columns: ['periodStart'] },
    { columns: ['idempotencyKey'], unique: true },
  ]
}
