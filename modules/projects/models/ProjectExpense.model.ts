import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Expense — a cost booked against a project (out-of-pocket, mileage,
 * meals, supplies, vendor invoice). Submitted by a team member, approved by
 * the project manager, optionally re-billable to the customer (turns into
 * an invoice line) and posts an AP entry to the accounting module.
 */
@Model({
  tableName: 'project_expenses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectExpense extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    taskId:    { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },

    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    expenseDate: { type: 'date', required: true },

    category: {
      type: 'enum',
      enumName: 'project_expense_category_enum',
      enum: ['travel', 'accommodation', 'meals', 'transport', 'mileage', 'fuel',
             'supplies', 'software', 'subscription', 'equipment', 'contractor',
             'training', 'communication', 'other'],
      default: 'other',
      required: true,
    },

    // ── Money ──
    amount:       { type: 'decimal', precision: 18, scale: 4, required: true },
    currencyId:   { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },
    taxAmount:    { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalAmount:  { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // Mileage helper (kms/miles × per-unit rate)
    distance:        { type: 'decimal', precision: 12, scale: 2 },
    distanceUomCode: { type: 'string', length: 10 },              // 'km' | 'mi'
    perDistanceRate: { type: 'decimal', precision: 12, scale: 4 },

    // ── Linkage ──
    vendorId:        { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    paymentMethod: {
      type: 'enum',
      enumName: 'project_expense_payment_enum',
      enum: ['cash', 'card', 'bank_transfer', 'mileage', 'reimbursement', 'company_card'],
      default: 'reimbursement',
    },
    receiptUrl:      { type: 'url', length: 1000 },
    invoiceId:       { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId:  { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    // ── Re-billing ──
    isBillable:        { type: 'boolean', default: false },
    billableAmount:    { type: 'decimal', precision: 18, scale: 4 },
    invoiceLineId:     { type: 'uuid', reference: { table: 'acc_invoice_lines', field: 'id', onDelete: 'SET NULL' } },
    rebilledAt:        { type: 'datetime' },

    // ── Approval ──
    state: {
      type: 'enum',
      enumName: 'project_expense_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'reimbursed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    submittedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    submittedAt:   { type: 'datetime' },
    approvedById:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt:    { type: 'datetime' },
    rejectedReason:{ type: 'text' },
    reimbursedAt:  { type: 'datetime' },

    tags:  { type: 'jsonb' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'state'] },
    { columns: ['submittedById'] },
    { columns: ['expenseDate'] },
    { columns: ['invoiceId'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('project:expense_submitted', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} expense(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('project:expense_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} expense(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'rejected' })
    return { effect: 'reload' as const, message: `${ids.length} expense(s) rejected`, type: 'warning' as const }
  }

  static async actionReimburse(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'reimbursed', reimbursedAt: new Date() })
      eventBus.emit('project:expense_reimbursed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} expense(s) reimbursed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'cancelled' })
    return { effect: 'reload' as const, message: `${ids.length} expense(s) cancelled`, type: 'warning' as const }
  }
}
