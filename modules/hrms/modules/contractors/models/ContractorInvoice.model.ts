import { BaseModel, Model } from '@buildlish/core'

/**
 * ContractorInvoice — an invoice raised by a contractor / agency
 * against a ContractorAssignment. Feeds AP + updates the
 * assignment's `invoicedAmount` / `paidAmount` on state changes.
 */
@Model({
  tableName: 'hr_contractor_invoices',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A contractor / agency invoice against an assignment.',
    module: 'hrms.contractors',
    nameField: 'code',
    summaryFields: ['code', 'contractorId', 'assignmentId', 'invoiceDate', 'amountGross', 'state'],
  },
})
export class ContractorInvoice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    externalInvoiceNumber: { type: 'string', length: 200 },
    contractorId: { type: 'uuid', required: true, reference: { table: 'hr_contractors', field: 'id', onDelete: 'CASCADE' } },
    agencyId: { type: 'uuid', reference: { table: 'hr_contractor_agencies', field: 'id', onDelete: 'SET NULL' } },
    assignmentId: { type: 'uuid', required: true, reference: { table: 'hr_contractor_assignments', field: 'id', onDelete: 'CASCADE' } },
    timesheetIds: { type: 'jsonb' },

    invoiceDate: { type: 'date', required: true },
    dueDate: { type: 'date' },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    lineItems: { type: 'jsonb', help: 'Array of {description, quantity, unit, rate, subtotal}.' },

    amountNet: { type: 'decimal', precision: 18, scale: 2 },
    taxAmount: { type: 'decimal', precision: 18, scale: 2 },
    withholdingAmount: { type: 'decimal', precision: 18, scale: 2 },
    amountGross: { type: 'decimal', precision: 18, scale: 2, required: true },
    currencyCode: { type: 'string', length: 10 },

    invoicePdfUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    hiringManagerApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    paidAt: { type: 'datetime' },
    paymentReference: { type: 'string', length: 200 },

    aiAnomalyFlags: { type: 'jsonb' },
    aiDuplicateOfInvoiceId: { type: 'uuid', reference: { table: 'hr_contractor_invoices', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_contractor_invoice_state_enum',
      enum: ['draft', 'received', 'awaiting_manager', 'awaiting_finance', 'approved', 'paid', 'partially_paid', 'rejected', 'disputed', 'cancelled', 'archived'],
      default: 'received',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['contractorId'] },
    { columns: ['assignmentId'] },
    { columns: ['state'] },
    { columns: ['invoiceDate'] },
  ]
}
