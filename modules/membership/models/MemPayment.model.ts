import { BaseModel, Model } from '@buildlish/core'

/**
 * MemPayment — payment log scoped to a membership. Thin wrapper over
 * the platform's payment session / invoice so the membership view can
 * answer "show me every charge on this card" in one query. Each row
 * links back to the canonical invoice + payment session.
 */
@Model({ tableName: 'mem_payments', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class MemPayment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    membershipId: { type: 'uuid', required: true, reference: { table: 'mem_memberships', field: 'id', onDelete: 'CASCADE' } },
    paymentKind: {
      type: 'enum', enumName: 'mem_payment_kind_enum',
      enum: ['joining_fee', 'first_period', 'renewal', 'pro_rated_top_up', 'upgrade_difference', 'freeze_fee', 'unfreeze_fee', 'cancellation_fee', 'late_payment_fee', 'guest_pass_purchase', 'add_on_service', 'refund'],
      required: true, default: 'renewal',
    },
    amount: { type: 'decimal', required: true, precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    chargedAt: { type: 'datetime', required: true, default: 'NOW()' },
    coveredFromDate: { type: 'date' },
    coveredToDate: { type: 'date' },
    state: {
      type: 'enum', enumName: 'mem_payment_state_enum',
      enum: ['pending', 'paid', 'failed', 'refunded', 'chargedback', 'cancelled', 'in_dispute'],
      required: true, default: 'pending',
    },
    paymentMethod: {
      type: 'enum', enumName: 'mem_payment_method_enum',
      enum: ['card', 'bank_transfer', 'cash', 'cheque', 'standing_order', 'wallet', 'corporate_invoice', 'mada', 'apple_pay', 'google_pay', 'stc_pay', 'tabby', 'tamara', 'paypal', 'crypto', 'other'],
      default: 'card',
    },
    paymentSessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    subscriptionCycleId: { type: 'uuid', reference: { table: 'commerce_subscription_cycles', field: 'id', onDelete: 'SET NULL' } },
    refundOfPaymentId: { type: 'uuid', reference: { table: 'mem_payments', field: 'id', onDelete: 'SET NULL' } },
    failureReason: { type: 'string', length: 500 },
    receiptUrl: { type: 'string', length: 1000 },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['membershipId', 'chargedAt'] },
    { columns: ['state', 'chargedAt'] },
    { columns: ['invoiceId'] },
    { columns: ['paymentSessionId'] },
  ]
}
