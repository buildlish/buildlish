import { BaseModel, Model } from '@buildlish/core'

/**
 * Loan product — the catalog of loan types an employer offers
 * (housing, education, vehicle, personal, emergency). Defines the
 * eligibility rules, interest model and the GL accounts the bookkeeping
 * side will post against. Applications copy these defaults at create.
 */
@Model({
  tableName: 'hr_loan_products',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LoanProduct extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    productType: {
      type: 'enum',
      enumName: 'hr_loan_product_type_enum',
      enum: ['housing', 'vehicle', 'education', 'medical', 'personal', 'emergency', 'wedding', 'travel', 'electronics', 'other'],
      default: 'personal',
    },

    minAmount: { type: 'decimal', precision: 18, scale: 2 },
    maxAmount: { type: 'decimal', precision: 18, scale: 2 },
    maxAsMonthlySalaryMultiple: { type: 'decimal', precision: 6, scale: 2 },

    interestType: {
      type: 'enum',
      enumName: 'hr_loan_product_interest_type_enum',
      enum: ['interest_free', 'flat', 'reducing_balance', 'subsidised', 'market_rate'],
      default: 'interest_free',
    },
    interestRate: { type: 'decimal', precision: 6, scale: 4, default: '0' },
    interestRateBenchmark: { type: 'string', length: 200 },

    repaymentMode: {
      type: 'enum',
      enumName: 'hr_loan_product_repayment_mode_enum',
      enum: ['payroll_deduction', 'standing_order', 'bank_transfer', 'mixed'],
      default: 'payroll_deduction',
    },
    repaymentFrequency: {
      type: 'enum',
      enumName: 'hr_loan_product_repayment_freq_enum',
      enum: ['monthly', 'biweekly', 'weekly', 'quarterly'],
      default: 'monthly',
    },
    minTenureMonths: { type: 'integer', default: 1 },
    maxTenureMonths: { type: 'integer', default: 60 },
    maxDeductionPercentOfSalary: { type: 'decimal', precision: 5, scale: 2, default: '40' },

    minServiceMonths: { type: 'integer', default: 6 },
    eligibleEmploymentTypes: { type: 'jsonb' },
    eligibleGradeIds: { type: 'jsonb' },
    eligibilityRule: { type: 'text' },
    requiresGuarantor: { type: 'boolean', default: false },
    requiresCollateral: { type: 'boolean', default: false },

    glReceivableAccountCode: { type: 'string', length: 60 },
    glInterestIncomeAccountCode: { type: 'string', length: 60 },
    glWriteOffAccountCode: { type: 'string', length: 60 },

    autoApproveBelowAmount: { type: 'decimal', precision: 18, scale: 2 },
    earlySettlementFeePercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    processingFee: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    insuranceRequired: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productType'] },
    { columns: ['isActive'] },
  ]
}
