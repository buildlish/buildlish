import { BaseModel, Model } from '@buildlish/core'

/**
 * MsVoucher — the double-entry cash/bank documents from the Vouchers
 * row: Petty Cash, Bank Payment, Bank Receipt and Journal. Each voucher
 * debits one account and credits another for `amount`; posting it
 * writes the matching LedgerEntry pair and moves party balances (e.g. a
 * Bank Receipt against a customer reduces their receivable — the basis
 * of "Salesman Recovery").
 */
@Model({
  tableName: 'mobile_soft_vouchers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MsVoucher extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    number: { type: 'string', required: true, length: 60, unique: true },
    voucherType: {
      type: 'enum',
      enumName: 'mobile_soft_voucher_type_enum',
      enum: ['petty_cash', 'bank_payment', 'bank_receipt', 'journal', 'cash_receipt', 'cash_payment'],
      required: true,
      default: 'bank_payment',
    },
    date: { type: 'date', required: true },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },

    // Posts against the STANDARD chart of accounts (acc_accounts) and the
    // standard contact book (contacts) — no module-local duplicates.
    debitAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    creditAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    partyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    amount: { type: 'decimal', precision: 16, scale: 2, required: true, default: '0' },

    paymentMode: {
      type: 'enum',
      enumName: 'mobile_soft_voucher_mode_enum',
      enum: ['cash', 'cheque', 'online', 'card'],
      default: 'cash',
    },
    chequeNo: { type: 'string', length: 60 },
    chequeDate: { type: 'date' },
    bankName: { type: 'string', length: 160 },
    referenceNo: { type: 'string', length: 80 },
    narration: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'mobile_soft_voucher_state_enum',
      enum: ['draft', 'posted', 'cancelled'],
      required: true,
      default: 'draft',
    },
  }

  static indexes = [
    { columns: ['number'], unique: true },
    { columns: ['voucherType', 'date'] },
    { columns: ['branchId', 'date'] },
    { columns: ['partyId'] },
    { columns: ['state'] },
  ]
}
