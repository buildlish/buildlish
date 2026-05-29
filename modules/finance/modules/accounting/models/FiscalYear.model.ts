import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'acc_fiscal_years',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FiscalYear extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },                   // 'FY 2024'
    code: { type: 'string', required: true, length: 30 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },

    state: {
      type: 'enum',
      enumName: 'acc_fy_state_enum',
      enum: ['open', 'soft_closed', 'closed', 'archived'],
      default: 'open',
      required: true,
    },

    // Realtime mode: no need to "close" to see numbers. soft_closed just
    // blocks new posting in past periods; closed locks accounting permanently.
    softClosedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['companyId', 'code'], unique: true },
    { columns: ['startDate', 'endDate'] },
  ]
}
