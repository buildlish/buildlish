import { BaseModel, Model } from '@buildlish/core'

/**
 * POSSession — one shift on one terminal.
 *
 * Lifecycle: `opening` → `opened` → `closing` → `closed` →
 * (optionally `rescue` when the manager has to force-close after a
 * crash). Drawer integrity is the whole point: opening cash, all
 * sales + cash movements during the shift, then closing cash must
 * match. The `differenceAmount` column is where shrink shows up.
 *
 * Cashier can have only one OPEN session per config at a time
 * (enforced by the engine, not a unique index — the index would
 * trip during a graceful re-open after an unclean close).
 *
 * The session also acts as the COGS/sales aggregator for the
 * day-end Z report: total sold, count by payment method, top
 * items. We denormalize those on close so the report stays cheap
 * to render even after years of data.
 */
@Model({
  tableName: 'pos_sessions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A POS shift — open/close cash, sales totals, payment breakdown.',
    module: 'pos',
    nameField: 'name',
    summaryFields: ['configId', 'state', 'startedAt', 'totalSalesAmount'],
  },
  workflow: {
    field: 'state',
    states: {
      opening: { label: 'Opening', sequence: 10, color: '#94A3B8' },
      opened:  { label: 'Opened',  sequence: 20, color: '#10B981' },
      closing: { label: 'Closing', sequence: 30, color: '#F59E0B' },
      closed:  { label: 'Closed',  sequence: 40, color: '#64748B' },
      rescue:  { label: 'Rescued', sequence: 50, color: '#EF4444' },
    },
    transitions: [
      { from: 'opening', to: 'opened' },
      { from: 'opened',  to: 'closing' },
      { from: 'closing', to: 'closed' },
      { from: 'opened',  to: 'rescue', groups: ['pos_manager'] },
      { from: 'closing', to: 'rescue', groups: ['pos_manager'] },
    ],
  },
})
export class POSSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Display name — auto-derived like "Cafe-1 / 2026-05-30 #1". */
    name: { type: 'string', length: 200 },

    configId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_configs', onDelete: 'CASCADE' },
    },

    /** Cashier who opened the session. */
    userId: { type: 'uuid', required: true },
    /** Cashier currently active — can change mid-shift if cashier
     *  hands off. */
    activeUserId: { type: 'uuid' },

    state: {
      type: 'enum',
      enumName: 'pos_session_state',
      enum: ['opening', 'opened', 'closing', 'closed', 'rescue'],
      default: 'opening',
    },

    startedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },

    /** Cash counted INTO the drawer at open. Manager-attested. */
    openingCash: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    /** Cash counted OUT at close. */
    closingCash: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    /** Expected cash from system (opening + sales − payouts).
     *  Engine fills on closing. */
    expectedCash: { type: 'decimal', precision: 14, scale: 2 },
    /** Counted minus expected. Negative = shrink. */
    differenceAmount: { type: 'decimal', precision: 14, scale: 2 },
    /** Free-text justification if differenceAmount != 0. */
    differenceNote: { type: 'text' },

    /** Denorm rollups for the Z-report. */
    orderCount: { type: 'integer', default: 0 },
    totalSalesAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    totalTaxAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    /** Breakdown by payment method — {methodCode: amount}. */
    paymentBreakdown: { type: 'jsonb' },
    /** Top-N items sold this shift — {productId, qty, amount}. */
    topItems: { type: 'jsonb' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['configId', 'state'] },
    { columns: ['userId'] },
    { columns: ['startedAt'] },
  ]
}
