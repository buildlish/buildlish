import { BaseModel, Model } from '@buildlish/core'

/**
 * Job offer term — one line item on an offer (base, variable, signing
 * bonus, equity, relocation, benefit, condition). Both monetary lines
 * and conditional terms (e.g. "subject to BG check", "tied to non-
 * compete") live here so the offer letter renders from one ordered
 * list.
 */
@Model({
  tableName: 'hr_job_offer_terms',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JobOfferTerm extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    offerId: { type: 'uuid', required: true, reference: { table: 'hr_job_offers', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 10 },

    termKind: {
      type: 'enum',
      enumName: 'hr_job_offer_term_kind_enum',
      enum: ['annual_base_salary', 'monthly_base_salary', 'variable_target', 'signing_bonus', 'retention_bonus', 'referral_bonus', 'relocation_allowance', 'housing_allowance', 'transport_allowance', 'meal_allowance', 'education_allowance', 'phone_allowance', 'equity_grant', 'health_insurance', 'life_insurance', 'pension', 'gratuity_eligibility', 'leave_entitlement', 'gym_wellbeing', 'visa_sponsorship', 'work_mode', 'reporting_relationship', 'probation_clause', 'non_compete', 'confidentiality', 'background_check', 'medical_clearance', 'conditional', 'custom'],
      required: true,
    },
    label: { type: 'string', length: 200 },
    description: { type: 'text' },

    isMonetary: { type: 'boolean', default: true },
    amount: { type: 'decimal', precision: 18, scale: 2 },
    percentOfBase: { type: 'decimal', precision: 5, scale: 2 },
    units: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 10 },
    annualisedValue: { type: 'decimal', precision: 18, scale: 2 },

    payoutTiming: {
      type: 'enum',
      enumName: 'hr_job_offer_term_payout_timing_enum',
      enum: ['on_joining', 'first_payroll', 'after_3_months', 'after_6_months', 'after_12_months', 'annually', 'monthly', 'tied_to_milestone', 'on_vesting', 'on_exit', 'as_incurred'],
    },
    clawbackEligible: { type: 'boolean', default: false },
    clawbackPeriodMonths: { type: 'integer' },

    isCondition: { type: 'boolean', default: false },
    conditionStatus: {
      type: 'enum',
      enumName: 'hr_job_offer_term_condition_status_enum',
      enum: ['pending', 'met', 'not_met', 'waived', 'in_progress'],
    },
    conditionMetAt: { type: 'datetime' },

    bandComparatio: { type: 'decimal', precision: 6, scale: 2 },
    marketP50Delta: { type: 'decimal', precision: 6, scale: 2 },

    isVisibleInLetter: { type: 'boolean', default: true },
    letterParagraph: { type: 'text' },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['offerId', 'sequence'] },
    { columns: ['termKind'] },
  ]
}
