import { BaseModel, Model } from '@buildlish/core'

/**
 * Full and Final line — one row per settlement component. The
 * `direction` enum (payable / receivable) and `lineKind` enum
 * together replace ERPNext's three child tables. Source linkage
 * (sourceTable + sourceId) lets the line trace back to the underlying
 * loan / leave allocation / asset assignment that produced it.
 */
@Model({
  tableName: 'hr_full_and_final_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FullAndFinalLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    statementId: { type: 'uuid', required: true, reference: { table: 'hr_full_and_final_statements', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 10 },

    direction: {
      type: 'enum',
      enumName: 'hr_fnf_line_direction_enum',
      enum: ['payable', 'receivable'],
      required: true,
    },
    lineKind: {
      type: 'enum',
      enumName: 'hr_fnf_line_kind_enum',
      enum: ['final_salary', 'leave_encashment', 'gratuity', 'bonus_pending', 'notice_pay', 'incentive', 'expense_reimbursement', 'pf_employer', 'arrears', 'advance_recovery', 'loan_outstanding', 'asset_return_cost', 'training_bond', 'tax_withholding', 'notice_short_pay', 'penalty', 'custom_credit', 'custom_debit', 'other'],
      required: true,
    },

    description: { type: 'string', length: 500 },
    quantity: { type: 'decimal', precision: 18, scale: 4 },
    rate: { type: 'decimal', precision: 18, scale: 4 },
    amount: { type: 'decimal', precision: 18, scale: 2, required: true },

    currencyCode: { type: 'string', length: 10 },

    sourceTable: { type: 'string', length: 100 },
    sourceId: { type: 'uuid' },
    sourceLineId: { type: 'uuid' },
    glAccountCode: { type: 'string', length: 60 },
    costCenterCode: { type: 'string', length: 60 },
    taxApplicable: { type: 'boolean', default: false },
    taxRate: { type: 'decimal', precision: 5, scale: 2 },
    taxAmount: { type: 'decimal', precision: 18, scale: 2 },

    isAutoComputed: { type: 'boolean', default: false },
    isWaived: { type: 'boolean', default: false },
    waivedReason: { type: 'string', length: 300 },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['statementId', 'sequence'] },
    { columns: ['direction', 'lineKind'] },
    { columns: ['sourceTable', 'sourceId'] },
  ]
}
