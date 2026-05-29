import { BaseModel, Model } from '@buildlish/core'

/**
 * BillingRun — one execution of the recurring-billing engine that
 * generates invoices for every subscription due in the window. Stored
 * with full diagnostics so failed runs can be re-attempted with
 * confidence.
 */
@Model({
  tableName: 'acc_billing_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BillingRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    runKind: {
      type: 'enum',
      enumName: 'acc_billing_run_kind_enum',
      enum: ['scheduled_daily', 'scheduled_monthly', 'on_demand', 'retry_dunning', 'usage_reconciliation', 'cycle_close', 'mid_cycle_change'],
      required: true,
      default: 'scheduled_daily',
    },

    triggeredByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    triggerSource: {
      type: 'enum',
      enumName: 'acc_billing_run_trigger_enum',
      enum: ['cron', 'manual', 'webhook', 'retry', 'mcp_agent'],
      default: 'cron',
    },

    // ─── Scope ─────────────────────────────────────────────────────
    asOfDate: { type: 'date', required: true },
    subscriptionIds: { type: 'jsonb' },                                                                // null = all due
    planIds: { type: 'jsonb' },
    customerIds: { type: 'jsonb' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_billing_run_state_enum',
      enum: ['queued', 'running', 'partial_success', 'completed', 'failed', 'cancelled', 'reverted'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    durationMs: { type: 'integer' },

    // ─── Results ────────────────────────────────────────────────────
    subscriptionsConsidered: { type: 'integer', default: 0 },
    subscriptionsBilled: { type: 'integer', default: 0 },
    subscriptionsSkipped: { type: 'integer', default: 0 },
    subscriptionsFailed: { type: 'integer', default: 0 },
    invoicesGenerated: { type: 'integer', default: 0 },
    paymentsAttempted: { type: 'integer', default: 0 },
    paymentsSucceeded: { type: 'integer', default: 0 },
    paymentsFailed: { type: 'integer', default: 0 },

    generatedInvoiceIds: { type: 'jsonb' },                                                            // [Invoice ids]
    failures: { type: 'jsonb' },                                                                       // [{subscriptionId, errorCode, errorMessage}]

    currencyTotals: { type: 'jsonb' },                                                                 // {USD: 12500.00, SAR: 30000.00}

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['asOfDate', 'state'] },
    { columns: ['state'] },
    { columns: ['triggerSource'] },
  ]
}
