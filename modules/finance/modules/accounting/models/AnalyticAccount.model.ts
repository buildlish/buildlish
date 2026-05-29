import { BaseModel, Model } from '@buildlish/core'

/**
 * Analytic Account — a free-form "cost centre" / "project bucket" that
 * sits ORTHOGONAL to the main CoA. Every journal line can carry one,
 * unlocking P&L slices the GL can't express directly.
 *
 * Example: a single revenue account "4001 Service Revenue" can be sliced
 * across analytic accounts for each ongoing project, giving per-project
 * P&L without polluting the CoA with one account per project.
 */
@Model({
  tableName: 'acc_analytic_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AnalyticAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    parentId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },

    // Tagging — analytic accounts can be classified by dimension type
    dimensionKind: {
      type: 'enum',
      enumName: 'acc_analytic_kind_enum',
      enum: ['project', 'department', 'branch', 'campaign', 'customer', 'product_line', 'custom'],
      default: 'project',
    },

    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },                              // when this is a customer-specific bucket
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    plan: { type: 'string', length: 100 },                    // analytical "plan" grouping

    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['parentPath'] },
    { columns: ['dimensionKind'] },
  ]
}
