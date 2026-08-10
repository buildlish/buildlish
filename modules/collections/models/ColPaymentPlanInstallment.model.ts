import { BaseModel, Model } from '@buildlish/core'

/**
 * ColPaymentPlanInstallment — one scheduled payment under a plan.
 * Each row tracks the due date, amount, and the canonical payment
 * session / invoice / journal posting once collected.
 */
@Model({ tableName: 'col_payment_plan_installments', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class ColPaymentPlanInstallment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    planId: { type: 'uuid', required: true, reference: { table: 'col_payment_plans', field: 'id', onDelete: 'CASCADE' } },
    caseId: { type: 'uuid', reference: { table: 'col_cases', field: 'id', onDelete: 'SET NULL' } },
    sequence: { type: 'integer', required: true, default: 1 },
    dueDate: { type: 'date', required: true },
    amountDue: { type: 'decimal', required: true, precision: 18, scale: 4 },
    amountPaid: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    state: {
      type: 'enum', enumName: 'col_payment_plan_installment_state_enum',
      enum: ['scheduled', 'queued_for_auto_charge', 'paid', 'partially_paid', 'past_due', 'in_grace', 'failed_charge', 'cancelled', 'restructured'],
      required: true, default: 'scheduled',
    },
    paidAt: { type: 'datetime' },
    paymentMethod: { type: 'string', length: 100 },
    paymentSessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    receiptUrl: { type: 'string', length: 1000 },
    failureReason: { type: 'string', length: 500 },
    autoChargeAttempts: { type: 'integer', default: 0 },
    lastAutoChargeAttemptAt: { type: 'datetime' },
    reminderSentCount: { type: 'integer', default: 0 },
    lastReminderSentAt: { type: 'datetime' },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['dueDate', 'state'] },
    { columns: ['caseId', 'state'] },
  ]
}
