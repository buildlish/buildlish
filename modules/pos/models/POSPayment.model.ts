import { BaseModel, Model } from '@buildlish/core'

/**
 * POSPayment — one payment slip on an order.
 *
 * An order can have multiple payments (split tender — cash + card).
 * The engine sums payments and transitions the order to `paid`
 * when total payments ≥ total due.
 *
 * `change` is recorded ONLY on the payment that triggered the
 * over-payment (so the receipt prints "tendered $20 / change $3.50"
 * on the cash line, not the card one).
 *
 * For card/wallet payments, `externalReference` records the
 * acquirer's transaction id for reconciliation against the bank
 * statement during day-end close.
 */
@Model({
  tableName: 'pos_payments',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class POSPayment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_orders', onDelete: 'CASCADE' },
    },
    sessionId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_sessions', onDelete: 'RESTRICT' },
    },
    methodId: {
      type: 'uuid',
      required: true,
      reference: { table: 'pos_payment_methods', onDelete: 'RESTRICT' },
    },

    amount: { type: 'decimal', precision: 14, scale: 2, required: true },
    tenderedAmount: { type: 'decimal', precision: 14, scale: 2 },
    /** Change due — typically only on cash payments. */
    changeAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },

    /** External acquirer reference (Stripe id, card terminal txn
     *  id, voucher number). */
    externalReference: { type: 'string', length: 200 },

    status: {
      type: 'enum',
      enumName: 'pos_payment_status',
      enum: ['pending', 'captured', 'failed', 'voided', 'refunded'],
      default: 'captured',
    },

    /** When the payment was captured. */
    capturedAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['sessionId'] },
    { columns: ['methodId'] },
    { columns: ['status'] },
  ]
}
