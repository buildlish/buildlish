import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * ColPaymentPlan — formal installment agreement for an overdue case.
 * The plan has a header (total, schedule, governing case) and child
 * `col_payment_plan_installments` rows for each scheduled payment.
 */
@Model({ tableName: 'col_payment_plans', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ColPaymentPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    caseId: { type: 'uuid', required: true, reference: { table: 'col_cases', field: 'id', onDelete: 'CASCADE' } },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    planKind: {
      type: 'enum', enumName: 'col_payment_plan_kind_enum',
      enum: ['equal_installments', 'declining_balance', 'balloon_final', 'custom_schedule', 'one_time_extension'],
      required: true, default: 'equal_installments',
    },
    totalAmount: { type: 'decimal', required: true, precision: 18, scale: 4 },
    interestPctApplied: { type: 'decimal', precision: 5, scale: 2 },
    setupFeeAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    numberOfInstallments: { type: 'integer', required: true, default: 3 },
    cadence: {
      type: 'enum', enumName: 'col_payment_plan_cadence_enum',
      enum: ['weekly', 'biweekly', 'monthly', 'quarterly', 'custom'],
      default: 'monthly',
    },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    state: {
      type: 'enum', enumName: 'col_payment_plan_state_enum',
      enum: ['proposed', 'pending_customer_signature', 'active', 'in_arrears', 'completed', 'cancelled_by_customer', 'cancelled_by_us', 'defaulted', 'restructured'],
      required: true, default: 'proposed',
    },
    autoChargeEnabled: { type: 'boolean', default: false },
    paymentMethodOnFileToken: { type: 'string', length: 200 },
    customerSignedAt: { type: 'datetime' },
    contractEnvelopeId: { type: 'uuid', reference: { table: 'esign_envelopes', field: 'id', onDelete: 'SET NULL' } },
    paidAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    remainingAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    nextInstallmentDueAt: { type: 'date' },
    installmentsPaidCount: { type: 'integer', default: 0 },
    installmentsMissedCount: { type: 'integer', default: 0 },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['caseId', 'state'] },
    { columns: ['customerContactId', 'state'] },
    { columns: ['nextInstallmentDueAt'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'active' })
      eventBus.emit('collections:payment_plan_activated', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} payment plan(s) activated`, type: 'success' as const }
  }

  static async actionDefault(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'defaulted' })
      eventBus.emit('collections:payment_plan_defaulted', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} payment plan(s) marked defaulted`, type: 'warning' as const }
  }
}
