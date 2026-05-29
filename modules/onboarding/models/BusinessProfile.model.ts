import { BaseModel, Model } from '@buildlish/core'

/**
 * BusinessProfile — the consultant's running understanding of the
 * tenant's business. Mutated incrementally through conversation;
 * each turn the AI may update one or more fields via the
 * `update_profile` tool.
 *
 * The profile is the *input* to PlanGenerator: niche + locale +
 * sub-segments determine which modules to enable, which workflow
 * templates to instantiate, what currency / tax / calendar to apply.
 *
 * Designed to grow with the business: an SMB starts with 3-4 fields
 * filled in; as they scale, more fields accrue and the consultant
 * proposes additional modules.
 */
@Model({
  tableName: 'business_profiles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class BusinessProfile extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id' } },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    // Industry & niche — drive recipe selection
    industry: {
      type: 'enum',
      enumName: 'biz_profile_industry_enum',
      enum: [
        'unknown',
        'automotive', 'retail', 'wholesale', 'services', 'consulting',
        'ecommerce', 'manufacturing', 'construction', 'real_estate',
        'hospitality', 'healthcare', 'education', 'logistics',
        'fintech', 'agriculture', 'media', 'nonprofit', 'other',
      ],
      default: 'unknown',
    },
    niche: { type: 'string', length: 200 }, // freeform: "new car dealer", "fruit wholesaler"
    subSegment: { type: 'string', length: 200 }, // "multi-brand", "single-brand", "luxury", "used"

    // Localization
    countryCode: { type: 'string', length: 2 }, // ISO 3166-1 alpha-2
    locale: { type: 'string', length: 10 }, // en_US, ar_SA, etc.
    currency: { type: 'string', length: 3 },
    timezone: { type: 'string', length: 64 },
    calendar: {
      type: 'enum',
      enumName: 'biz_profile_calendar_enum',
      enum: ['gregorian', 'hijri', 'persian', 'thai', 'ethiopian'],
      default: 'gregorian',
    },
    textDirection: {
      type: 'enum',
      enumName: 'biz_profile_textdir_enum',
      enum: ['ltr', 'rtl'],
      default: 'ltr',
    },

    // Regulatory
    vatRate: { type: 'decimal', precision: 5, scale: 4 }, // 0.15 for KSA
    einvoicingScheme: { type: 'string', length: 50 }, // 'zatca', 'fatoorah', 'gst', etc.
    fiscalYearStart: { type: 'string', length: 5 }, // 'MM-DD' e.g. '01-01'

    // Scale & shape
    sizeBand: {
      type: 'enum',
      enumName: 'biz_profile_size_enum',
      enum: ['solo', 'micro', 'small', 'medium', 'large', 'enterprise'],
      default: 'micro',
    },
    employeeCount: { type: 'integer' },
    monthlyRevenueBand: { type: 'string', length: 50 },
    operatesB2B: { type: 'boolean', default: true },
    operatesB2C: { type: 'boolean', default: false },
    multiBranch: { type: 'boolean', default: false },
    multiCurrency: { type: 'boolean', default: false },

    // What they sell — products / services taxonomy snapshot
    sellsPhysical: { type: 'boolean', default: false },
    sellsServices: { type: 'boolean', default: false },
    sellsSubscriptions: { type: 'boolean', default: false },
    productCategories: { type: 'jsonb', default: [] }, // ["new_cars", "parts", "accessories"]
    brandsCarried: { type: 'jsonb', default: [] },

    // Goals — what they came here to do
    primaryGoals: { type: 'jsonb', default: [] }, // ["track_leads", "issue_quotes", "manage_inventory"]
    painPoints: { type: 'jsonb', default: [] },

    // Capabilities they already have — used to recommend integrations
    existingTools: { type: 'jsonb', default: [] }, // ["whatsapp_business", "google_workspace", ...]

    // Knowledge accrual — free-text notes the consultant has learned
    knowledge: { type: 'jsonb', default: [] }, // [{ topic, fact, source, learnedAt }]

    // Lifecycle
    status: {
      type: 'enum',
      enumName: 'biz_profile_status_enum',
      enum: ['drafting', 'consulting', 'planning', 'configured', 'active', 'paused'],
      default: 'drafting',
    },
    completeness: { type: 'integer', default: 0 }, // 0-100, how much we know
    lastConsultedAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['companyId'], name: 'idx_biz_profile_company' },
    { columns: ['industry'] },
    { columns: ['countryCode'] },
    { columns: ['status'] },
  ]
}
