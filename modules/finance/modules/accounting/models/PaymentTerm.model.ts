import { BaseModel, Model } from '@buildlish/core'

/**
 * Payment Term — installment schedule for invoices/bills.
 *
 *   "Net 30"             → 100% due 30 days after invoice
 *   "2/10 Net 30"        → 100% due 30 days, 2% discount if paid in 10 days
 *   "50% upfront, 50% in 30" → two installments
 *   "Milestone"          → custom schedule lines per project milestone
 *
 * `schedule` is a jsonb array of installment specs. The invoice posting
 * engine expands this into PaymentScheduleLines tied to the invoice.
 *
 *   schedule: [
 *     { sequence: 10, percent: 50,  dueAfterDays: 0,  description: 'Deposit' },
 *     { sequence: 20, percent: 50,  dueAfterDays: 30, description: 'Balance' },
 *   ]
 *
 *   schedule with cash discount:
 *     [{ percent: 100, dueAfterDays: 30, cashDiscountPercent: 2, cashDiscountDays: 10 }]
 */
@Model({
  tableName: 'acc_payment_terms',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentTerm extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Installment schedule. See above for shape.
    schedule: { type: 'jsonb', required: true },

    // Cash-discount window applied across all lines (per-line still wins)
    earlyDiscountPercent: { type: 'decimal', precision: 6, scale: 3 },
    earlyDiscountDays: { type: 'integer' },

    // Default for new customers (per-partner override on contacts)
    isDefaultSales: { type: 'boolean', default: false },
    isDefaultPurchase: { type: 'boolean', default: false },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['isActive'] },
  ]
}
