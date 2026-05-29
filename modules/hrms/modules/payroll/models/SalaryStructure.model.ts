import { BaseModel, Model } from '@buildlish/core'

/**
 * Salary Structure — an ordered list of SalaryComponents that defines
 * how a payslip is computed for a given band of employees.
 *
 * Typical structures: "KSA — Senior Engineer", "US — W-2 Standard",
 * "UAE — Manager + Housing Allowance".
 */
@Model({
  tableName: 'hr_salary_structures',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalaryStructure extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    countryCode: { type: 'string', length: 3 },                            // 'SA', 'AE', 'US'
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    parentStructureId: { type: 'uuid', reference: { table: 'hr_salary_structures', field: 'id', onDelete: 'SET NULL' } },
    payPeriod: {
      type: 'enum',
      enumName: 'hr_salary_structure_pay_period_enum',
      enum: ['weekly', 'biweekly', 'semimonthly', 'monthly', 'quarterly', 'annual'],
      default: 'monthly',
    },

    isActive: { type: 'boolean', default: true },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode'] },
  ]
}
