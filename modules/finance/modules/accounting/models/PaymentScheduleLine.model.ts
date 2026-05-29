import { BaseModel, Model } from '@buildlish/core'

/**
 * Payment Schedule Line — a single installment of an invoice's payment plan.
 *
 * Created when an invoice is posted: the engine expands the invoice's
 * PaymentTerm.schedule into one row per installment.
 *
 *   Net 30                    → 1 line (100% in 30 days)
 *   50% upfront / 50% in 30   → 2 lines
 *   Milestone                 → N lines, each tied to a delivery date
 *
 * Aged-AR aggregates over these instead of the invoice header so
 * partial-paid invoices show correct buckets per installment.
 *
 * Cash discount: when an installment carries `cashDiscountAmount > 0`
 * and the payment lands before `cashDiscountValidUntil`, the engine
 * posts the discount to `cash_discount_given` (or `cash_discount_taken`
 * on the vendor side) automatically.
 */
@Model({
  tableName: 'acc_payment_schedule_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentScheduleLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    invoiceId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },
    description: { type: 'string', length: 250 },

    // ── Money ───────────────────────────────────────────────────────
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    paidAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    currencyCode: { type: 'string', length: 3 },

    // ── Schedule ────────────────────────────────────────────────────
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    dueDate: { type: 'date', required: true },

    // ── Cash discount ──────────────────────────────────────────────
    cashDiscountAmount: { type: 'decimal', precision: 24, scale: 6 },
    cashDiscountValidUntil: { type: 'date' },

    // ── State ───────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_schedule_line_state_enum',
      enum: ['pending', 'partial', 'paid', 'overdue', 'cancelled'],
      default: 'pending',
      required: true,
    },

    // ── Dunning tracking ───────────────────────────────────────────
    followupLevel: { type: 'integer', default: 0 },
    followupLastAt: { type: 'datetime' },
    followupNextAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['invoiceId'] },
    { columns: ['dueDate', 'state'] },
    { columns: ['state', 'followupNextAt'] },
  ]
}
