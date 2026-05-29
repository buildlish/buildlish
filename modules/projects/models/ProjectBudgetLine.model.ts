import { BaseModel, Model } from '@buildlish/core'

/**
 * Budget Line — one category (labour / materials / travel / subcontract
 * / contingency / overhead) within a ProjectBudget. The sum of lines'
 * planned amounts should match the budget header (engine enforces).
 */
@Model({
  tableName: 'project_budget_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectBudgetLine extends BaseModel {
  static schema = {
    id:       { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    budgetId: { type: 'uuid', required: true,
                reference: { table: 'project_budgets', field: 'id', onDelete: 'CASCADE' } },

    category: {
      type: 'enum',
      enumName: 'project_budget_line_category_enum',
      enum: ['labour', 'materials', 'subcontract', 'travel', 'equipment', 'software',
             'training', 'marketing', 'overhead', 'contingency', 'other'],
      default: 'labour',
      required: true,
    },

    glAccountId:        { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId:  { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    plannedAmount: { type: 'decimal', precision: 18, scale: 4, required: true },
    actualAmount:  { type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true },
    committedAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true },
    remainingAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true },

    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['budgetId', 'sequence'] },
    { columns: ['glAccountId'] },
  ]
}
