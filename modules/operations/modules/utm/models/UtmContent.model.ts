import { BaseModel, Model } from '@buildlish/core'

/**
 * UtmContent — an ad variant or content piece under a campaign:
 * 'banner_top_red', 'email_subject_v2', 'youtube_pre_roll_30s'. Used
 * for A/B testing within a campaign.
 */
@Model({
  tableName: 'ops_utm_contents',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class UtmContent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 200 },                       // 'banner_top_red'
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    campaignId: { type: 'uuid', reference: { table: 'ops_utm_campaigns', field: 'id', onDelete: 'CASCADE' } },

    contentKind: {
      type: 'enum',
      enumName: 'ops_utm_content_kind_enum',
      enum: ['banner_image', 'banner_video', 'native_ad', 'email_subject', 'email_body', 'landing_section', 'cta_button', 'ad_copy', 'thumbnail', 'creative_asset', 'experiment_variant', 'other'],
      default: 'other',
    },

    // ─── Variant grouping (for A/B) ────────────────────────────────
    abExperimentCode: { type: 'string', length: 100 },                          // 'spring_2026_hero'
    variantLabel: { type: 'string', length: 60 },                               // 'A','B','control'
    trafficSharePct: { type: 'decimal', precision: 5, scale: 2 },               // 50.00

    // ─── Creative asset ────────────────────────────────────────────
    creativeUrl: { type: 'string', length: 500 },
    creativeDocumentId: { type: 'uuid' },                                       // links doc_documents
    previewImageUrl: { type: 'string', length: 500 },
    headline: { type: 'string', length: 300 },
    bodyText: { type: 'text' },
    callToAction: { type: 'string', length: 100 },

    // ─── Performance (cached) ──────────────────────────────────────
    impressions: { type: 'integer', default: 0 },
    clicks: { type: 'integer', default: 0 },
    conversions: { type: 'integer', default: 0 },
    revenue: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    ctr: { type: 'decimal', precision: 5, scale: 4 },
    conversionRate: { type: 'decimal', precision: 5, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    isActive: { type: 'boolean', default: true, required: true },
    isWinner: { type: 'boolean', default: false },                              // chosen post-A/B
    declaredWinnerAt: { type: 'datetime' },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['campaignId', 'code'], unique: true },
    { columns: ['abExperimentCode', 'variantLabel'] },
    { columns: ['isActive'] },
  ]
}
