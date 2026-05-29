import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentRefundOp — one refund request against a PaymentSession.
 * One session can have many refund ops (multiple partial refunds).
 * Tracks operator who initiated, provider id, fee disposition, and the
 * GL credit note (if linked).
 */
@Model({
  tableName: 'acc_payment_refund_ops',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentRefundOp extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // RFD-2026-00001
    sessionId: { type: 'uuid', required: true, reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'RESTRICT' } },

    refundKind: {
      type: 'enum',
      enumName: 'acc_payment_refund_kind_enum',
      enum: ['customer_requested', 'goodwill', 'fraud_correction', 'duplicate_charge', 'service_issue', 'cancellation', 'partial_return', 'tax_correction'],
      required: true,
      default: 'customer_requested',
    },

    currencyCode: { type: 'string', required: true, length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    feeRefunded: { type: 'decimal', precision: 24, scale: 6 },
    feeAbsorbedByMerchant: { type: 'decimal', precision: 24, scale: 6 },

    reason: { type: 'string', length: 300 },
    providerRefundId: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'acc_payment_refund_state_enum',
      enum: ['draft', 'pending', 'submitted', 'processing', 'succeeded', 'failed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    requestedAt: { type: 'datetime' },
    succeededAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    failureCode: { type: 'string', length: 100 },
    failureMessage: { type: 'string', length: 1000 },

    initiatedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },

    creditNoteInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sessionId', 'state'] },
    { columns: ['state', 'requestedAt'] },
    { columns: ['providerRefundId'] },
  ]
}
