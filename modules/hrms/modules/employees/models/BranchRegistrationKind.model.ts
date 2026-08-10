import { BaseModel, Model } from '@buildlish/core'

/**
 * Branch registration kind — the seedable catalog of every kind of
 * statutory/governmental registration a branch can hold, across every
 * country. Shipped with a comprehensive seed (~100 entries covering
 * KSA, UAE, Qatar, Bahrain, Kuwait, Oman, US, UK, EU, Germany,
 * France, Italy, Netherlands, Canada, Australia, India, Singapore,
 * Hong Kong, Japan, China, Brazil, Mexico, South Africa, Nigeria,
 * Kenya, Egypt, Turkey, Indonesia, Philippines, Thailand, Vietnam,
 * etc.) — HR adds new kinds via config, not migrations.
 *
 * Each row carries the country hint, typical renewal cadence,
 * typical filing frequency, and default contribution rates so
 * populating a new branch's registrations comes with sensible
 * defaults out of the box.
 */
@Model({
  tableName: 'hr_branch_registration_kinds',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BranchRegistrationKind extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 300 },
    localName: { type: 'string', length: 300 },
    description: { type: 'text' },
    abbreviation: { type: 'string', length: 30 },
    icon: { type: 'string', length: 60 },

    // Broad category — enum stays small + stable, unlike the kind list.
    category: {
      type: 'enum',
      enumName: 'hr_branch_reg_kind_category_enum',
      enum: ['company_incorporation', 'trade_license', 'tax_authority', 'social_security', 'health_insurance', 'pension_provident', 'unemployment_insurance', 'workers_compensation', 'labour_ministry', 'immigration_work_permit', 'data_protection', 'chamber_of_commerce', 'sector_regulator', 'municipal_local', 'import_export', 'stock_exchange', 'esg_environmental', 'iso_certification', 'nationalisation_quota', 'wage_protection_system', 'gratuity_trust', 'workplace_welfare', 'other'],
      required: true,
    },

    // Country scoping — null / 'GLOBAL' means broadly applicable
    countryCode: { type: 'string', length: 5 },
    countryName: { type: 'string', length: 100 },
    jurisdictionSubdivision: { type: 'string', length: 100 },
    isGlobalConcept: { type: 'boolean', default: false },

    issuingAuthorityName: { type: 'string', length: 300 },
    issuingAuthorityLocalName: { type: 'string', length: 300 },
    authorityWebsite: { type: 'string', length: 500 },
    authorityApiEndpoint: { type: 'string', length: 500 },
    supportsElectronicFiling: { type: 'boolean', default: false },

    // Typical defaults — new branches inherit these unless overridden
    typicalRenewalCadence: {
      type: 'enum',
      enumName: 'hr_branch_reg_kind_renewal_cadence_enum',
      enum: ['annual', 'biennial', 'triennial', 'quinquennial', 'monthly', 'quarterly', 'on_change_only', 'lifetime', 'other'],
    },
    typicalFilingFrequency: {
      type: 'enum',
      enumName: 'hr_branch_reg_kind_filing_freq_enum',
      enum: ['none', 'monthly', 'bimonthly', 'quarterly', 'half_yearly', 'annual', 'event_triggered', 'ad_hoc'],
    },
    defaultRenewalReminderDays: { type: 'integer', default: 60 },
    defaultRetentionYears: { type: 'integer' },

    typicalEmployerRatePercent: { type: 'decimal', precision: 6, scale: 3 },
    typicalEmployeeRatePercent: { type: 'decimal', precision: 6, scale: 3 },
    typicalMonthlyCap: { type: 'decimal', precision: 18, scale: 2 },
    typicalCurrencyCode: { type: 'string', length: 10 },

    isMandatoryDefault: { type: 'boolean', default: true },
    isSanctionRiskDefault: { type: 'boolean', default: false },
    appliesToNationalsOnlyDefault: { type: 'boolean', default: false },
    appliesToExpatsOnlyDefault: { type: 'boolean', default: false },
    coversPayrollTax: { type: 'boolean', default: false },
    coversPension: { type: 'boolean', default: false },
    coversMedical: { type: 'boolean', default: false },
    coversWorkInjury: { type: 'boolean', default: false },
    coversUnemployment: { type: 'boolean', default: false },

    // Reference material
    officialGuideUrl: { type: 'string', length: 500 },
    templateFormNumber: { type: 'string', length: 60 },
    templateFormUrl: { type: 'string', length: 500 },
    exampleNumberFormat: { type: 'string', length: 200 },
    numberFormatRegex: { type: 'string', length: 500 },

    supportedLanguages: { type: 'jsonb' },
    aliases: { type: 'jsonb' },
    tags: { type: 'jsonb' },
    sequence: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode', 'category'] },
    { columns: ['category'] },
    { columns: ['isGlobalConcept'] },
    { columns: ['isActive'] },
  ]
}
