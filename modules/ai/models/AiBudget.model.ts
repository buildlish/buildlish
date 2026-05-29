import { BaseModel, Model } from '@buildlish/core'

/**
 * AiBudget — per-tenant cost / rate caps (P4).
 *
 * One row per (tenant, period) — `period` rolls forward
 * automatically. SecurityGate.checkBudget() reads the current
 * period's row, denies the run if any cap is hit, and increments
 * the counters after a successful run.
 *
 * Caps are independent: hitting any one denies. Soft caps emit a
 * warning event; hard caps deny. Without an explicit row the
 * tenant defaults to the platform soft-cap (managed elsewhere).
 */
@Model({
  tableName: 'ai_budgets',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Per-tenant per-period cost / rate caps and current consumption.',
    module: 'ai',
    nameField: 'period',
    summaryFields: ['period', 'tokensUsed', 'toolCallsMade', 'runsMade', 'estCostUsd'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class AiBudget extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    period: { type: 'string', required: true, length: 20, help: 'ISO period bucket — e.g. "2026-05-27" for a daily budget, "2026-05" for monthly.' },
    granularity: { type: 'enum', enum: ['hour', 'day', 'month'], default: 'day' },

    // Caps (null = no cap on that dimension).
    maxTokens: { type: 'bigint' },
    maxToolCalls: { type: 'integer' },
    maxRuns: { type: 'integer' },
    maxCostUsd: { type: 'decimal' },

    // Soft-cap thresholds (0..1). When usage crosses, emit a warning event.
    softWarnAt: { type: 'decimal', default: 0.8 },

    // Counters.
    tokensUsed: { type: 'bigint', default: 0 },
    toolCallsMade: { type: 'integer', default: 0 },
    runsMade: { type: 'integer', default: 0 },
    estCostUsd: { type: 'decimal', default: 0 },

    // When a hard cap fires.
    lastDenialAt: { type: 'timestamptz' },
    lastDenialReason: { type: 'string', length: 200 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['period', 'granularity'], unique: true },
  ]
}
