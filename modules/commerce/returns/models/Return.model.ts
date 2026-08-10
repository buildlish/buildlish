import { BaseModel, Model } from '@buildlish/core'

/**
 * Return (RMA) — customer's request to send items back.
 *
 * Lifecycle: `requested` → `approved` → `received` → `resolved`
 *            ↘ `rejected`               ↘ `partial` (some restocked, some not)
 *
 *   requested  — customer submitted via portal
 *   approved   — merchant accepted; shipping label issued
 *   received   — package arrived; lines inspected
 *   resolved   — refund / gift-card / exchange complete
 *   rejected   — merchant denied (outside window, no proof, etc.)
 *
 * Refunds happen through the original PaymentSession when
 * possible; merchants can override to a gift card for partial
 * returns (better for the merchant's cash flow).
 */
@Model({
  tableName: 'commerce_returns',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A return request — items the customer wants to send back.',
    module: 'commerce.returns',
    nameField: 'rmaNumber',
    summaryFields: ['state', 'salesOrderId', 'refundAmount', 'createdAt'],
  },
  workflow: {
    field: 'state',
    states: {
      requested: { label: 'Requested', sequence: 10, color: '#F59E0B' },
      approved:  { label: 'Approved',  sequence: 20, color: '#0EA5E9' },
      received:  { label: 'Received',  sequence: 30, color: '#7C3AED' },
      resolved:  { label: 'Resolved',  sequence: 40, color: '#10B981' },
      partial:   { label: 'Partial',   sequence: 45, color: '#94A3B8' },
      rejected:  { label: 'Rejected',  sequence: 50, color: '#EF4444' },
    },
    transitions: [
      { from: 'requested', to: 'approved' },
      { from: 'requested', to: 'rejected' },
      { from: 'approved',  to: 'received' },
      { from: 'received',  to: 'resolved' },
      { from: 'received',  to: 'partial' },
      { from: 'approved',  to: 'rejected' },  // never showed up
    ],
  },
})
export class Return extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Human-readable identifier — RMA-2026-05-30-0042. Generated
     *  on approve so denied requests don't consume a number. */
    rmaNumber: { type: 'string', length: 100, unique: true },

    salesOrderId: { type: 'uuid', required: true },
    customerId: { type: 'uuid' },
    customerEmail: { type: 'string', length: 250 },

    state: {
      type: 'enum',
      enumName: 'commerce_return_state',
      enum: ['requested', 'approved', 'received', 'resolved', 'partial', 'rejected'],
      default: 'requested',
    },

    /** Customer's reason — free-form, supplements per-line reasons. */
    customerNote: { type: 'text' },
    /** Internal merchant note. */
    internalNote: { type: 'text' },

    /** Refund destination. */
    refundDestination: {
      type: 'enum',
      enumName: 'commerce_return_refund_destination',
      enum: ['original_payment', 'gift_card', 'manual'],
      default: 'original_payment',
    },
    /** Issued gift card code when destination = 'gift_card'. */
    refundGiftCardId: {
      type: 'uuid',
      reference: { table: 'commerce_gift_cards', onDelete: 'SET NULL' },
    },
    refundAmount: { type: 'decimal', precision: 14, scale: 2, default: 0 },
    refundCurrency: { type: 'string', length: 8 },
    refundedAt: { type: 'datetime' },

    /** Shipping label issued for the return (when included). */
    returnLabelUrl: { type: 'url' },
    returnTrackingNumber: { type: 'string', length: 100 },

    /** Approve / receive / resolve timestamps for SLA reporting. */
    approvedAt: { type: 'datetime' },
    receivedAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },

    /** Who made the state transitions. */
    approvedBy: { type: 'uuid' },
    receivedBy: { type: 'uuid' },
    resolvedBy: { type: 'uuid' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['rmaNumber'], unique: true },
    { columns: ['salesOrderId'] },
    { columns: ['customerId'] },
    { columns: ['customerEmail'] },
    { columns: ['state'] },
  ]
}
