import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtPayment — drawdown, scheduled payment, prepayment, fee payment,
 * or interest payment against a DebtInstrument.
 */
@Model({
  tableName: 'acc_debt_payments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DebtPayment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    instrumentId: { type: 'uuid', required: true, reference: { table: 'acc_debt_instruments', field: 'id', onDelete: 'RESTRICT' } },
    scheduleId: { type: 'uuid', reference: { table: 'acc_debt_schedules', field: 'id', onDelete: 'SET NULL' } },

    paymentKind: {
      type: 'enum',
      enumName: 'acc_debt_payment_kind_enum',
      enum: ['drawdown', 'principal_repayment', 'interest_payment', 'fee_payment', 'prepayment', 'default_interest', 'penalty', 'refinance_payoff', 'rollover', 'conversion'],
      required: true,
    },

    valueDate: { type: 'date', required: true },
    currencyCode: { type: 'string', required: true, length: 3 },
    principalAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    interestAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    feeAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },
    totalAmountCompany: { type: 'decimal', precision: 24, scale: 6 },

    state: {
      type: 'enum',
      enumName: 'acc_debt_payment_state_enum',
      enum: ['draft', 'scheduled', 'approved', 'dispatched', 'settled', 'reconciled', 'failed', 'cancelled', 'reversed'],
      required: true,
      default: 'draft',
    },
    settledAt: { type: 'datetime' },

    // ─── Linkage ───────────────────────────────────────────────────
    paymentInstructionId: { type: 'uuid', reference: { table: 'acc_payment_instructions', field: 'id', onDelete: 'SET NULL' } },
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['instrumentId', 'valueDate'] },
    { columns: ['paymentKind', 'state'] },
    { columns: ['scheduleId'] },
  ]
}
