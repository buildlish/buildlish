import { BaseModel, Model } from '@buildlish/core'

/**
 * HR letter type — the catalog of on-demand letters HR issues to
 * employees on request. Global by design: salary certificate, NOC,
 * experience certificate, bank loan support, address proof, embassy
 * visa letter, reference letter, retirement acknowledgement,
 * relieving letter, warning, promotion notice — all one type per
 * kind.
 *
 * Distinct from `AppointmentLetter` (hr.lifecycle) which is
 * specifically for hire/promotion/transfer/increment/relieving
 * lifecycle letters that flow through those state machines. HrLetter
 * covers everything else: routine, employee-self-service letters.
 */
@Model({
  tableName: 'hr_hr_letter_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HrLetterType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    icon: { type: 'string', length: 60 },

    letterKind: {
      type: 'enum',
      enumName: 'hr_letter_type_kind_enum',
      enum: ['salary_certificate', 'salary_transfer_certificate', 'employment_verification', 'employment_status_letter', 'no_objection_certificate', 'travel_noc', 'consulate_visa_support', 'embassy_invitation', 'bank_loan_support', 'credit_card_support', 'mortgage_support', 'address_proof', 'residency_proof', 'income_proof', 'experience_certificate', 'service_certificate', 'reference_letter', 'character_reference', 'relieving_letter', 'clearance_letter', 'return_from_leave', 'leave_confirmation', 'leave_denial', 'warning_letter_verbal', 'warning_letter_written', 'improvement_notice', 'termination_notice', 'redundancy_notice', 'retirement_notice', 'promotion_announcement', 'increment_announcement', 'bonus_announcement', 'transfer_letter', 'deputation_letter', 'business_trip_letter', 'training_sponsorship', 'education_sponsorship', 'family_visa_support', 'dependent_medical_insurance', 'work_from_home_confirmation', 'relocation_support', 'custom'],
      required: true,
    },
    category: {
      type: 'enum',
      enumName: 'hr_letter_type_category_enum',
      enum: ['income_financial', 'employment_verification', 'immigration_travel', 'career_progression', 'discipline', 'separation', 'benefits', 'personal_life_events', 'training_development', 'general', 'custom'],
      default: 'general',
    },

    defaultTemplateId: { type: 'uuid', reference: { table: 'hr_hr_letter_templates', field: 'id', onDelete: 'SET NULL' } },

    isRequestable: { type: 'boolean', default: true },
    isSelfService: { type: 'boolean', default: true },
    isHrOnly: { type: 'boolean', default: false },
    isConfidential: { type: 'boolean', default: false },
    requiresManagerApproval: { type: 'boolean', default: false },
    requiresHrApproval: { type: 'boolean', default: false },
    requiresLegalReview: { type: 'boolean', default: false },
    requiresDirectorApproval: { type: 'boolean', default: false },
    autoIssueOnRequest: { type: 'boolean', default: false },

    turnaroundSlaHours: { type: 'integer' },
    validityDays: { type: 'integer' },
    maxRequestsPerYear: { type: 'integer' },
    cooldownDaysBetweenRequests: { type: 'integer' },

    requiresEsign: { type: 'boolean', default: false },
    requiresPhysicalStamp: { type: 'boolean', default: false },
    requiresOfficialLetterhead: { type: 'boolean', default: true },
    requiresBranchStamp: { type: 'boolean', default: true },

    availableLanguages: { type: 'jsonb' },
    eligibleEmploymentTypes: { type: 'jsonb' },
    eligibleGradeIds: { type: 'jsonb' },
    minTenureMonths: { type: 'integer' },
    excludeEmployeeStates: { type: 'jsonb' },

    displayFee: { type: 'decimal', precision: 18, scale: 2 },
    feeCurrencyCode: { type: 'string', length: 10 },
    feeChargedToEmployee: { type: 'boolean', default: false },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['letterKind'] },
    { columns: ['category'] },
  ]
}
