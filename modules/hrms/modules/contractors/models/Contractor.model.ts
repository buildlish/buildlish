import { BaseModel, Model } from '@buildlish/core'

/**
 * Contractor — a non-employee person we engage for work. Modelled
 * separately from Employee to keep tax/legal boundaries clean: no
 * benefits, no payroll deductions, tax form is 1099 / T4A / CIS /
 * self-invoiced depending on jurisdiction. Some countries call these
 * consultants, some call them freelancers — same shape here.
 *
 * `misclassificationRiskScore` is set by `contractors.classify_risk`
 * and drives the "should we convert this contractor to an employee?"
 * conversation.
 */
@Model({
  tableName: 'hr_contractors',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A non-employee person engaged for work (freelancer, consultant, agency-supplied contractor).',
    module: 'hrms.contractors',
    nameField: 'fullName',
    summaryFields: ['code', 'fullName', 'engagementKind', 'countryCode', 'agencyId', 'state'],
  },
})
export class Contractor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    fullName: { type: 'string', required: true, length: 300 },
    displayName: { type: 'string', length: 300 },
    email: { type: 'string', length: 200 },
    phone: { type: 'string', length: 60 },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    avatarUrl: { type: 'string', length: 500 },
    engagementKind: {
      type: 'enum',
      enumName: 'hr_contractor_engagement_kind_enum',
      enum: ['freelancer_1099_us', 'sole_prop', 'ltd_company_uk_ir35', 'gmbh_freelancer', 'sarl_freelancer', 'llc_service_provider', 'consultant_via_agency', 'staffing_agency_placement', 'eor_placement', 'peo_placement', 'gig_worker', 'other'],
      required: true,
    },
    agencyId: { type: 'uuid', reference: { table: 'hr_contractor_agencies', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    residentTaxCountryCode: { type: 'string', length: 5 },

    // Legal + tax
    businessName: { type: 'string', length: 300 },
    taxIdNumber: { type: 'string', length: 200 },
    vatNumber: { type: 'string', length: 200 },
    umbrellaCompanyName: { type: 'string', length: 300 },
    hasSignedNda: { type: 'boolean', default: false },
    hasSignedIpAssignment: { type: 'boolean', default: false },
    hasSignedContract: { type: 'boolean', default: false },
    contractDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    w9OrEquivalentDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    insuranceCertificateDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    insuranceExpiresOn: { type: 'date' },

    // Rate
    defaultBillingRate: { type: 'decimal', precision: 18, scale: 2 },
    defaultCostRate: { type: 'decimal', precision: 18, scale: 2 },
    rateUnit: {
      type: 'enum',
      enumName: 'hr_contractor_rate_unit_enum',
      enum: ['hour', 'day', 'week', 'month', 'deliverable', 'milestone', 'retainer_monthly'],
      default: 'hour',
    },
    rateCurrency: { type: 'string', length: 10 },

    // Skills + role
    primaryRole: { type: 'string', length: 200 },
    skillTags: { type: 'jsonb' },

    // AI compliance
    misclassificationRiskScore: { type: 'decimal', precision: 4, scale: 3 },
    misclassificationLastEvaluatedAt: { type: 'datetime' },
    misclassificationSignals: { type: 'jsonb', help: 'Array of {signal, weight, why}.' },
    aiRecommendation: {
      type: 'enum',
      enumName: 'hr_contractor_ai_recommendation_enum',
      enum: ['maintain_contractor', 'add_agency_buffer', 'restructure_engagement', 'convert_to_employee', 'reduce_control', 'escalate_to_legal'],
    },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },

    firstEngagedAt: { type: 'date' },
    lastEngagedAt: { type: 'date' },
    state: {
      type: 'enum',
      enumName: 'hr_contractor_state_enum',
      enum: ['candidate', 'onboarding', 'active', 'on_hold', 'off_boarded', 'converted_to_employee', 'blacklisted', 'archived'],
      default: 'candidate',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['engagementKind'] },
    { columns: ['agencyId'] },
    { columns: ['state'] },
    { columns: ['misclassificationRiskScore'] },
  ]
}
