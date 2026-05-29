import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'acc_accounting_periods',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AccountingPeriod extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },                   // 'Mar 2024'
    code: { type: 'string', required: true, length: 30 },                    // '2024-03'
    fiscalYearId: { type: 'uuid', required: true, reference: { table: 'acc_fiscal_years', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date', required: true },
    sequence: { type: 'integer', default: 10 },

    state: {
      type: 'enum',
      enumName: 'acc_period_state_enum',
      enum: ['open', 'soft_closed', 'closed'],
      default: 'open',
      required: true,
    },
  }

  static indexes = [
    { columns: ['fiscalYearId'] },
    { columns: ['code'] },
    { columns: ['startDate', 'endDate'] },
  ]
}
