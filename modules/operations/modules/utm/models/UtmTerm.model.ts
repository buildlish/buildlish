import { BaseModel, Model } from '@buildlish/core'

/**
 * UtmTerm — a search keyword or audience-targeting tag. Lets SEM teams
 * group sales by the keyword that closed the deal.
 *
 * Two flavours via `termKind`: paid keywords (bid + quality score) and
 * audience tags (interest, lookalike, retargeting list).
 */
@Model({
  tableName: 'ops_utm_terms',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class UtmTerm extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    term: { type: 'string', required: true, length: 200 },
    normalizedTerm: { type: 'string', length: 200 },                            // lowercased, stemmed
    description: { type: 'text' },
    campaignId: { type: 'uuid', reference: { table: 'ops_utm_campaigns', field: 'id', onDelete: 'SET NULL' } },

    termKind: {
      type: 'enum',
      enumName: 'ops_utm_term_kind_enum',
      enum: ['paid_keyword', 'organic_keyword', 'audience_interest', 'audience_lookalike', 'audience_retargeting', 'audience_custom_list', 'product_hashtag', 'placement', 'topic', 'other'],
      required: true,
      default: 'paid_keyword',
    },
    matchType: {
      type: 'enum',
      enumName: 'ops_utm_term_match_type_enum',
      enum: ['exact', 'phrase', 'broad', 'broad_match_modifier', 'negative', 'not_applicable'],
      default: 'broad',
    },

    // ─── Paid term economics ──────────────────────────────────────
    bidAmount: { type: 'decimal', precision: 18, scale: 6 },
    bidCurrencyCode: { type: 'string', length: 3 },
    qualityScore: { type: 'integer' },                                          // 1..10 (Google)
    avgPositionRank: { type: 'decimal', precision: 5, scale: 2 },

    // ─── Performance (cached) ─────────────────────────────────────
    impressions: { type: 'integer', default: 0 },
    clicks: { type: 'integer', default: 0 },
    conversions: { type: 'integer', default: 0 },
    revenue: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    cost: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    ctr: { type: 'decimal', precision: 5, scale: 4 },

    language: { type: 'string', length: 10 },
    country: { type: 'string', length: 2 },

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['campaignId', 'term'] },
    { columns: ['normalizedTerm'] },
    { columns: ['termKind', 'isActive'] },
  ]
}
