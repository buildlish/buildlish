import { BaseModel, Model } from '@buildlish/core'

/**
 * Salary band — min / mid / max for a (grade, location, currency)
 * triple, with separate columns for base, total cash and total comp so
 * the org can run band-fit reports without recomputing.
 */
@Model({
  tableName: 'hr_salary_bands',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SalaryBand extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    name: { type: 'string', length: 300 },

    payGradeId: { type: 'uuid', required: true, reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'CASCADE' } },
    countryCode: { type: 'string', length: 5 },
    city: { type: 'string', length: 100 },
    locationLabel: { type: 'string', length: 200 },
    jobFamily: { type: 'string', length: 100 },

    currencyCode: { type: 'string', length: 10, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    baseMin: { type: 'decimal', precision: 18, scale: 2 },
    baseMid: { type: 'decimal', precision: 18, scale: 2 },
    baseMax: { type: 'decimal', precision: 18, scale: 2 },

    targetBonusPercent: { type: 'decimal', precision: 5, scale: 2 },
    targetVariablePercent: { type: 'decimal', precision: 5, scale: 2 },

    totalCashMin: { type: 'decimal', precision: 18, scale: 2 },
    totalCashMid: { type: 'decimal', precision: 18, scale: 2 },
    totalCashMax: { type: 'decimal', precision: 18, scale: 2 },

    equityTarget: { type: 'decimal', precision: 18, scale: 2 },
    equityType: {
      type: 'enum',
      enumName: 'hr_salary_band_equity_type_enum',
      enum: ['none', 'options', 'rsu', 'phantom', 'cash_equivalent'],
      default: 'none',
    },

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    source: { type: 'string', length: 200 },

    isActive: { type: 'boolean', default: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['payGradeId', 'countryCode'] },
    { columns: ['currencyCode'] },
    { columns: ['isActive'] },
  ]
}
