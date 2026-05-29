import { BaseModel, Model } from '@buildlish/core'

/**
 * CashflowSignal — one expected future cash event. Sourced from
 * multiple places (open invoice, scheduled lease payment, recurring
 * subscription, planned capex, payroll cycle, manual override). The
 * forecast engine sums signals over time to produce projections.
 *
 *   - One signal per future cash event, regardless of source.
 *   - `confidencePct` lets the engine compute weighted projections
 *     (a contracted SO is 100; a sales pipeline opportunity is 30).
 *   - `probability­Source` makes it auditable why a forecast moved.
 */
@Model({
  tableName: 'acc_cashflow_signals',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class CashflowSignal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    expectedDate: { type: 'date', required: true },
    direction: {
      type: 'enum',
      enumName: 'acc_cashflow_direction_enum',
      enum: ['inflow', 'outflow'],
      required: true,
    },

    signalKind: {
      type: 'enum',
      enumName: 'acc_cashflow_signal_kind_enum',
      enum: ['open_invoice', 'open_bill', 'scheduled_payment', 'recurring_subscription_due', 'lease_payment', 'loan_repayment', 'payroll_cycle', 'tax_filing', 'capex_planned', 'sales_pipeline', 'recurring_expense', 'fx_swap', 'one_off_manual', 'historical_pattern', 'ml_prediction'],
      required: true,
    },

    // ─── Source linkage (polymorphic) ──────────────────────────────
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' } },
    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'CASCADE' } },
    subscriptionId: { type: 'uuid', reference: { table: 'acc_subscriptions', field: 'id', onDelete: 'CASCADE' } },
    leaseScheduleId: { type: 'uuid', reference: { table: 'acc_lease_schedules', field: 'id', onDelete: 'CASCADE' } },

    // ─── Money ──────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Probability ────────────────────────────────────────────────
    confidencePct: { type: 'decimal', precision: 5, scale: 2, default: '100.00' },
    probabilitySource: {
      type: 'enum',
      enumName: 'acc_cashflow_probability_source_enum',
      enum: ['contracted', 'historical_average', 'partner_history', 'manual_override', 'ml_model'],
      default: 'contracted',
    },

    // ─── Bank account targeting ────────────────────────────────────
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },                 // expected to settle through this account

    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    category: { type: 'string', length: 100 },                                                          // 'revenue','payroll','rent','taxes',…

    // ─── State / outcome ───────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_cashflow_signal_state_enum',
      enum: ['active', 'realized', 'missed', 'rescheduled', 'cancelled', 'superseded'],
      required: true,
      default: 'active',
    },
    realizedAt: { type: 'date' },
    realizedAmount: { type: 'decimal', precision: 24, scale: 6 },
    realizedJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    isManualOverride: { type: 'boolean', default: false },
    overrideRationale: { type: 'string', length: 300 },
    addedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    description: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['expectedDate', 'direction'] },
    { columns: ['signalKind', 'state'] },
    { columns: ['bankAccountId', 'expectedDate'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['invoiceId'] },
    { columns: ['subscriptionId'] },
    { columns: ['state'] },
  ]
}
