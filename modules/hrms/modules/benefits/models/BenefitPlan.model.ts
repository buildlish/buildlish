import { BaseModel, Model } from '@buildlish/core'

/**
 * BenefitPlan — a specific plan the employer offers to (some or all)
 * employees. E.g. "PPO Gold — 2026 US", "Bupa Silver — 2026 UAE",
 * "Star Health Family Floater — 2026 IN". Multiple plans per carrier
 * per year is normal.
 *
 * Consumed by the `benefits.recommend_plan` AI skill: given an
 * employee's family, budget, prior claims, and preference profile,
 * the skill scores every eligible plan and proposes the top 3 with
 * plain-language rationale.
 */
@Model({
  tableName: 'hr_benefit_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A specific benefit plan (medical, dental, vision, life, disability, wellness) offered by a carrier for a plan year.',
    module: 'hrms.benefits',
    nameField: 'name',
    summaryFields: ['code', 'name', 'planKind', 'coverageTier', 'planYear', 'employerContributionPercent', 'isActive'],
  },
})
export class BenefitPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    carrierId: { type: 'uuid', required: true, reference: { table: 'hr_benefit_carriers', field: 'id', onDelete: 'RESTRICT' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },

    planKind: {
      type: 'enum',
      enumName: 'hr_benefit_plan_kind_enum',
      enum: ['medical', 'dental', 'vision', 'life', 'accidental_death', 'short_term_disability', 'long_term_disability', 'critical_illness', 'travel_insurance', 'pension_provident', 'retirement_401k', 'esop', 'wellness', 'mental_health_eap', 'gym_fitness', 'meal_voucher', 'commuter_transit', 'childcare_stipend', 'tuition_reimbursement', 'legal_assistance', 'pet_insurance', 'financial_advisor', 'other'],
      required: true,
    },
    coverageTier: {
      type: 'enum',
      enumName: 'hr_benefit_plan_tier_enum',
      enum: ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'basic', 'standard', 'premium', 'custom'],
    },
    networkKind: {
      type: 'enum',
      enumName: 'hr_benefit_plan_network_enum',
      enum: ['hmo', 'ppo', 'epo', 'pos', 'hdhp_hsa', 'indemnity', 'na'],
    },

    planYear: { type: 'integer' },
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },

    // ── Cost sharing ───────────────────────────────────────────
    employerContributionPercent: { type: 'decimal', precision: 6, scale: 3 },
    employerMonthlyContribution: { type: 'decimal', precision: 18, scale: 2 },
    employeeMonthlyCost: { type: 'decimal', precision: 18, scale: 2 },
    employeeMonthlyCostWithSpouse: { type: 'decimal', precision: 18, scale: 2 },
    employeeMonthlyCostWithChildren: { type: 'decimal', precision: 18, scale: 2 },
    employeeMonthlyCostFamily: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    // ── Coverage limits ────────────────────────────────────────
    annualCoverageLimit: { type: 'decimal', precision: 18, scale: 2 },
    deductibleIndividual: { type: 'decimal', precision: 18, scale: 2 },
    deductibleFamily: { type: 'decimal', precision: 18, scale: 2 },
    outOfPocketMaxIndividual: { type: 'decimal', precision: 18, scale: 2 },
    outOfPocketMaxFamily: { type: 'decimal', precision: 18, scale: 2 },
    copayGpVisit: { type: 'decimal', precision: 18, scale: 2 },
    copaySpecialistVisit: { type: 'decimal', precision: 18, scale: 2 },
    copayEr: { type: 'decimal', precision: 18, scale: 2 },
    coinsurancePercent: { type: 'decimal', precision: 5, scale: 2 },

    // ── Coverage detail (jsonb for flexibility) ────────────────
    coversPreventive: { type: 'boolean', default: true },
    coversMaternity: { type: 'boolean', default: true },
    coversMentalHealth: { type: 'boolean', default: false },
    coversDentalIncluded: { type: 'boolean', default: false },
    coversVisionIncluded: { type: 'boolean', default: false },
    coversPrescriptionDrugs: { type: 'boolean', default: true },
    coversInternational: { type: 'boolean', default: false },
    coversPreExistingConditions: { type: 'boolean', default: true },
    hasWaitingPeriod: { type: 'boolean', default: false },
    waitingPeriodDays: { type: 'integer' },

    // ── Eligibility ────────────────────────────────────────────
    eligibleEmploymentTypes: { type: 'jsonb' },
    eligibleGradeIds: { type: 'jsonb' },
    eligibleBranchIds: { type: 'jsonb' },
    minTenureMonths: { type: 'integer', default: 0 },
    minWeeklyHours: { type: 'decimal', precision: 5, scale: 2 },
    allowsDependents: { type: 'boolean', default: true },
    maxDependents: { type: 'integer' },
    childMaxAge: { type: 'integer' },
    childMaxAgeIfStudent: { type: 'integer' },

    // ── Reference material ─────────────────────────────────────
    summaryDocumentUrl: { type: 'string', length: 500 },
    fullBenefitBookletUrl: { type: 'string', length: 500 },
    networkProviderDirectoryUrl: { type: 'string', length: 500 },
    formularyUrl: { type: 'string', length: 500 },
    imageUrl: { type: 'string', length: 500 },
    sequence: { type: 'integer', default: 10 },
    isDefault: { type: 'boolean', default: false },
    isRecommendedForFamilies: { type: 'boolean', default: false },
    isBudgetFriendly: { type: 'boolean', default: false },
    isPremium: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['carrierId'] },
    { columns: ['planKind'] },
    { columns: ['planYear'] },
    { columns: ['isActive'] },
    { columns: ['branchId'] },
  ]
}
