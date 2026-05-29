import { BaseModel, Model } from '@buildlish/core'

/**
 * Gratuity rule — end-of-service benefit formula (KSA Labour Law,
 * UAE, India Payment of Gratuity Act, Bangladesh, etc.). One rule
 * per country/regime, with the slab structure expressed as jsonb
 * (years-of-service → multiplier of monthly basic).
 *
 * Examples encoded:
 *   - KSA: 0.5 month per year for first 5 years, full month thereafter
 *   - UAE: 21 days per year for first 5 years, 30 days thereafter
 *   - India: 15 days basic per year of service, capped at 20 lakhs
 */
@Model({
  tableName: 'hr_gratuity_rules',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GratuityRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    countryCode: { type: 'string', required: true, length: 5 },
    legalReference: { type: 'string', length: 300 },
    appliesToContractTypes: { type: 'jsonb' },

    minimumServiceYears: { type: 'decimal', precision: 5, scale: 2, default: '1' },
    serviceCountKind: {
      type: 'enum',
      enumName: 'hr_gratuity_service_kind_enum',
      enum: ['continuous_service', 'pro_rata_months', 'pro_rata_days', 'rounded_up'],
      default: 'continuous_service',
    },

    basisType: {
      type: 'enum',
      enumName: 'hr_gratuity_basis_enum',
      enum: ['last_basic_salary', 'last_gross_salary', 'average_12_months', 'average_24_months', 'basic_plus_allowances', 'custom_formula'],
      default: 'last_basic_salary',
    },
    componentsIncluded: { type: 'jsonb' },

    slabs: { type: 'jsonb' },
    capValue: { type: 'decimal', precision: 18, scale: 2 },
    taxExemptValue: { type: 'decimal', precision: 18, scale: 2 },

    voluntaryResignationPercent: { type: 'decimal', precision: 5, scale: 2, default: '100' },
    terminationPercent: { type: 'decimal', precision: 5, scale: 2, default: '100' },
    deathPercent: { type: 'decimal', precision: 5, scale: 2, default: '100' },
    retirementPercent: { type: 'decimal', precision: 5, scale: 2, default: '100' },
    forfeitureCriteria: { type: 'text' },

    accrualKind: {
      type: 'enum',
      enumName: 'hr_gratuity_accrual_kind_enum',
      enum: ['monthly', 'annual', 'on_exit_only'],
      default: 'monthly',
    },
    accrueOnBooks: { type: 'boolean', default: true },
    glLiabilityAccountCode: { type: 'string', length: 60 },
    glExpenseAccountCode: { type: 'string', length: 60 },

    isActive: { type: 'boolean', default: true },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode'] },
    { columns: ['isActive'] },
  ]
}
