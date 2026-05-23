import { BaseModel, Model } from '@buildlish/core'

/**
 * Invoice — header for any billable document:
 *   • customer_invoice    — invoice you SEND to a customer
 *   • vendor_bill         — bill you RECEIVE from a vendor
 *   • customer_credit     — refund credit note to a customer
 *   • vendor_refund       — refund from a vendor
 *
 * Lines live in `invoice_lines` (one-to-many). Payments link via
 * `payments.invoiceId` (one-to-many for partial payment support).
 *
 * The workflow stays the same regardless of business: draft → posted →
 * paid / cancelled. Run the standard Saga from federation module to
 * orchestrate (e.g. post + send + sync to accounting).
 */
@Model({
  tableName: 'invoices',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Invoice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    number:    { type: 'string', length: 60,
                 help: 'Sequence-assigned on post; null while draft' },
    reference: { type: 'string', length: 120,
                 help: 'External reference / PO number / vendor invoice no.' },

    type: {
      type: 'enum',
      enumName: 'invoice_type_enum',
      enum: ['customer_invoice', 'vendor_bill', 'customer_credit', 'vendor_refund'],
      default: 'customer_invoice',
      required: true,
    },

    // ── Parties ──
    contactId: { type: 'uuid', required: true,
                 reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' },
                 help: 'Customer for customer_*, vendor for vendor_*' },

    // ── Dates ── (no DB-level default — issueDate is set by the
    // module when posting; the DDL builder quotes string defaults
    // and PostgreSQL won't accept the literal 'CURRENT_DATE')
    issueDate: { type: 'date' },
    dueDate:   { type: 'date' },
    postedAt:  { type: 'timestamptz' },

    // ── Currency & totals ──
    currencyId: { type: 'uuid',
                  reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    subtotal:   { type: 'decimal', precision: 18, scale: 4, default: 0 },
    taxTotal:   { type: 'decimal', precision: 18, scale: 4, default: 0 },
    discount:   { type: 'decimal', precision: 18, scale: 4, default: 0 },
    total:      { type: 'decimal', precision: 18, scale: 4, default: 0 },
    amountPaid: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    amountDue:  { type: 'decimal', precision: 18, scale: 4, default: 0 },

    // ── Status ──
    status: {
      type: 'enum',
      enumName: 'invoice_status_enum',
      enum: ['draft', 'posted', 'paid', 'partially_paid', 'cancelled', 'overdue'],
      default: 'draft',
      required: true,
    },

    // ── Soft fields ──
    notes:        { type: 'text', help: 'Visible on the printed document' },
    internalNote: { type: 'text', help: 'Internal only — not on the document' },
    metadata:     { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['status'] },
    { columns: ['type'] },
    { columns: ['contactId'] },
    { columns: ['dueDate'] },
    { columns: ['number'] },
  ]
}
