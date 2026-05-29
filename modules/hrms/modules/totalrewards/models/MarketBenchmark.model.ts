import { BaseModel, Model } from '@buildlish/core'

/**
 * Market benchmark — externally sourced comp data for a (role,
 * grade, location, currency) tuple. Multiple sources can coexist
 * (Mercer, Radford, AON, LinkedIn, Pave, in-house) — each row is
 * one quote, with the source + as-of date + sample size + bands.
 *
 * Pay equity checks and total rewards statements both consult this
 * to compute market percentile + delta.
 */
@Model({
  tableName: 'hr_market_benchmarks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MarketBenchmark extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    name: { type: 'string', length: 200 },

    sourceProvider: {
      type: 'enum',
      enumName: 'hr_market_benchmark_source_enum',
      enum: ['mercer', 'aon', 'radford_aon', 'willis_towers_watson', 'hay_group', 'pave', 'figures', 'opencomp', 'linkedin_salary', 'glassdoor', 'levels_fyi', 'payscale', 'salary_com', 'in_house_survey', 'peer_share', 'public_sector_pay_grid', 'custom'],
      required: true,
    },
    sourceSurvey: { type: 'string', length: 200 },
    sourceUrl: { type: 'string', length: 500 },
    asOfDate: { type: 'date', required: true },
    sampleSize: { type: 'integer' },

    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    jobFamily: { type: 'string', length: 200 },
    roleLevelLabel: { type: 'string', length: 100 },
    industry: { type: 'string', length: 100 },
    companySizeBucket: {
      type: 'enum',
      enumName: 'hr_market_benchmark_size_enum',
      enum: ['startup_1_50', 'sme_51_250', 'mid_251_1000', 'large_1001_5000', 'enterprise_5001_plus', 'public_co', 'any'],
    },
    countryCode: { type: 'string', length: 5 },
    city: { type: 'string', length: 100 },
    locationLabel: { type: 'string', length: 200 },

    currencyCode: { type: 'string', length: 10, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    baseP10: { type: 'decimal', precision: 18, scale: 2 },
    baseP25: { type: 'decimal', precision: 18, scale: 2 },
    baseP50: { type: 'decimal', precision: 18, scale: 2 },
    baseP75: { type: 'decimal', precision: 18, scale: 2 },
    baseP90: { type: 'decimal', precision: 18, scale: 2 },
    baseMean: { type: 'decimal', precision: 18, scale: 2 },

    totalCashP25: { type: 'decimal', precision: 18, scale: 2 },
    totalCashP50: { type: 'decimal', precision: 18, scale: 2 },
    totalCashP75: { type: 'decimal', precision: 18, scale: 2 },

    totalCompP50: { type: 'decimal', precision: 18, scale: 2 },
    totalCompP75: { type: 'decimal', precision: 18, scale: 2 },

    bonusTargetPercent: { type: 'decimal', precision: 5, scale: 2 },
    equityPercentOfBaseP50: { type: 'decimal', precision: 5, scale: 2 },

    annualMovementPercent: { type: 'decimal', precision: 5, scale: 2 },
    confidenceLevel: {
      type: 'enum',
      enumName: 'hr_market_benchmark_confidence_enum',
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true },
    expiresAt: { type: 'date' },
  }

  static indexes = [
    { columns: ['payGradeId', 'countryCode'] },
    { columns: ['jobPositionId'] },
    { columns: ['sourceProvider'] },
    { columns: ['asOfDate'] },
    { columns: ['isActive'] },
  ]
}
