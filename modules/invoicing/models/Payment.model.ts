import { BaseModel, Model } from '@buildlish/core'

/**
 * Payment — money in or out, optionally linked to an invoice.
 * One invoice can have many payments (partial pay / overpayments).
 * A payment with no invoiceId is a standalone receipt or disbursement.
 */
@Model({
  tableName: 'payments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Payment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    number:    { type: 'string', length: 60 },
    reference: { type: 'string', length: 120, help: 'Bank ref / transaction id' },

    direction: {
      type: 'enum',
      enumName: 'payment_direction_enum',
      enum: ['inbound', 'outbound'],
      default: 'inbound',
      required: true,
    },

    // ── Links ──
    contactId: { type: 'uuid', required: true,
                 reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    invoiceId: { type: 'uuid',
                 reference: { table: 'invoices', field: 'id', onDelete: 'SET NULL' } },

    // ── Amounts ──
    currencyId: { type: 'uuid',
                  reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    amount:     { type: 'decimal', precision: 18, scale: 4, default: 0, required: true },

    // ── Method ──
    method: {
      type: 'enum',
      enumName: 'payment_method_enum',
      enum: ['cash', 'bank_transfer', 'card', 'check', 'mobile_wallet', 'crypto', 'other'],
      default: 'bank_transfer',
      required: true,
    },

    // ── Timing & status ──
    paidAt:      { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    status: {
      type: 'enum',
      enumName: 'payment_status_enum',
      enum: ['draft', 'pending', 'completed', 'failed', 'refunded'],
      default: 'completed',
      required: true,
    },

    notes:    { type: 'text' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['invoiceId'] },
    { columns: ['contactId'] },
    { columns: ['status'] },
    { columns: ['direction'] },
    { columns: ['paidAt'] },
  ]
}
