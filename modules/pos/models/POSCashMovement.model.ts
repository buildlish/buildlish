import { BaseModel, Model } from '@buildlish/core'

/**
 * POSCashMovement — every non-sale cash event during a session.
 *
 *   `put_in`   — manager drops more change into the drawer
 *   `payout`   — cash taken out to pay a delivery driver, etc.
 *   `safe_drop` — large bills moved to the safe
 *   `correction` — reconciliation adjustment at close
 *
 * Session's expectedCash = openingCash + cashSales + put_in
 *                          − payouts − safe_drops + corrections.
 * The engine recomputes this on every cash movement so the close
 * screen always shows the current expected amount.
 */
@Model({
  tableName: 'pos_cash_movements',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class POSCashMovement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    sessionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_sessions', onDelete: 'CASCADE' },
    },

    kind: {
      type: 'enum',
      enumName: 'pos_cash_movement_kind',
      enum: ['put_in', 'payout', 'safe_drop', 'correction'],
      required: true,
    },

    /** Positive — the kind tells us direction. */
    amount: { type: 'decimal', precision: 14, scale: 2, required: true },

    reason: { type: 'string', length: 200 },

    /** Manager approval. Required for payouts above a threshold
     *  — enforced by the engine, not the schema. */
    approvedBy: { type: 'uuid' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['sessionId'] },
    { columns: ['kind'] },
  ]
}
