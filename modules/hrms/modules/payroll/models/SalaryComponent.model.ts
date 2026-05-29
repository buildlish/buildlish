import { BaseModel, Model } from '@buildlish/core'

/**
 * Salary Component — the atomic earning, deduction, or tax line.
 *
 * Examples:
 *   BASIC        earning   fixed      6000
 *   HRA          earning   percent_of basic  *  0.40
 *   TRANSPORT    earning   fixed      500
 *   GOSI_EMP     deduction percent_of basic  *  0.09  (employee share)
 *   GOSI_COMP    contrib   percent_of basic  *  0.12  (company share, not on payslip)
 *   INCOME_TAX   tax       formula    `taxable * bracket(taxable)`
 */
@Model({
  tableName: 'hr_salary_components',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalaryComponent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    componentType: {
      type: 'enum',
      enumName: 'hr_salary_component_type_enum',
      enum: ['earning', 'deduction', 'tax', 'contribution', 'reimbursement', 'loan'],
      default: 'earning',
      required: true,
    },

    // How is the amount computed?
    computeMethod: {
      type: 'enum',
      enumName: 'hr_salary_component_compute_method_enum',
      enum: ['fixed', 'percent_of_basic', 'percent_of_gross', 'percent_of_component', 'per_day', 'per_hour', 'formula'],
      default: 'fixed',
    },
    amount: { type: 'decimal', precision: 18, scale: 4, default: '0' },              // fixed amount
    rate: { type: 'decimal', precision: 8, scale: 5, default: '0' },                 // 0.40 = 40%
    baseComponentCode: { type: 'string', length: 60 },                               // for percent_of_component
    formula: { type: 'text' },                                                       // sandboxed JS expr

    // Effect on aggregates
    appearsOnPayslip: { type: 'boolean', default: true },                            // false for company contributions
    includeInGross: { type: 'boolean', default: true },
    includeInNet: { type: 'boolean', default: true },
    includeInTaxable: { type: 'boolean', default: true },

    // Sequencing
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    // Accounting (posting to GL)
    debitAccountCode: { type: 'string', length: 60 },
    creditAccountCode: { type: 'string', length: 60 },

    color: { type: 'string', length: 20 },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['componentType'] },
  ]
}
