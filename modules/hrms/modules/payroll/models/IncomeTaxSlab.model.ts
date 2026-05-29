import { BaseModel, Model } from '@buildlish/core'

/**
 * Income tax slab — per-country, per-tax-regime banded tax rate. One
 * row per (country, regime, fiscal year, slab). Payroll engine looks
 * up the applicable slab and applies the rate to the income above
 * `slabFrom`. Surcharges + cess live in `additionalCharges` jsonb so
 * country-specific add-ons (India 4% cess, UK NI bands) don't fork
 * the schema.
 */
@Model({
  tableName: 'hr_income_tax_slabs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IncomeTaxSlab extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', length: 200 },

    countryCode: { type: 'string', required: true, length: 5 },
    regime: {
      type: 'enum',
      enumName: 'hr_tax_slab_regime_enum',
      enum: ['default', 'new_regime', 'old_regime', 'simplified', 'flat', 'progressive', 'expat_special', 'resident', 'non_resident'],
      default: 'default',
    },
    fiscalYear: { type: 'string', length: 30 },
    payrollPeriodId: { type: 'uuid', reference: { table: 'hr_payroll_periods', field: 'id', onDelete: 'SET NULL' } },

    slabSequence: { type: 'integer', required: true },
    slabFrom: { type: 'decimal', precision: 18, scale: 2, required: true },
    slabTo: { type: 'decimal', precision: 18, scale: 2 },

    taxRatePercent: { type: 'decimal', precision: 6, scale: 4, required: true },
    flatComponent: { type: 'decimal', precision: 18, scale: 2 },

    appliesToIncomeKind: {
      type: 'enum',
      enumName: 'hr_tax_slab_income_kind_enum',
      enum: ['salary', 'bonus', 'dividend', 'capital_gain', 'rental', 'aggregated_all', 'social_security', 'medicare', 'unemployment_insurance', 'pension', 'other'],
      default: 'salary',
    },
    appliesToFilingStatus: {
      type: 'enum',
      enumName: 'hr_tax_slab_filing_status_enum',
      enum: ['single', 'married_joint', 'married_separate', 'head_of_household', 'all'],
      default: 'all',
    },
    appliesToAgeMin: { type: 'integer' },
    appliesToAgeMax: { type: 'integer' },

    additionalCharges: { type: 'jsonb' },
    surchargeRatePercent: { type: 'decimal', precision: 6, scale: 4 },
    cessRatePercent: { type: 'decimal', precision: 6, scale: 4 },

    currencyCode: { type: 'string', length: 10, required: true },
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },

    sourceReference: { type: 'string', length: 300 },
    sourceUrl: { type: 'string', length: 500 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode', 'regime', 'fiscalYear'] },
    { columns: ['effectiveFrom'] },
    { columns: ['isActive'] },
  ]
}
