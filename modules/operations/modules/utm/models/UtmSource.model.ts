import { BaseModel, Model } from '@buildlish/core'

/**
 * UtmSource — first-class catalog row per traffic origin: 'google',
 * 'facebook', 'newsletter', 'direct', 'partner_xyz'. SalesOrder still
 * carries the flat `utmSource` string for fast scan, but joining
 * against this table unlocks: aliasing ('linkedin.com' → 'linkedin'),
 * source-level budget tracking, and channel groupings.
 */
@Model({
  tableName: 'ops_utm_sources',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class UtmSource extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // 'google','facebook','newsletter'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    sourceKind: {
      type: 'enum',
      enumName: 'ops_utm_source_kind_enum',
      enum: ['search_engine', 'social_network', 'email_provider', 'referrer_site', 'affiliate', 'marketplace', 'direct', 'offline', 'partner', 'app_store', 'video', 'podcast', 'sms', 'whatsapp', 'qr_code', 'unknown'],
      required: true,
      default: 'unknown',
    },
    channelGroup: {
      type: 'enum',
      enumName: 'ops_utm_channel_group_enum',
      enum: ['paid_search', 'organic_search', 'paid_social', 'organic_social', 'email', 'referral', 'display', 'direct', 'affiliate', 'video', 'offline', 'partner', 'other'],
      default: 'other',
    },

    domain: { type: 'string', length: 200 },                                    // 'google.com'
    aliases: { type: 'jsonb' },                                                 // ['google.com','google.co.uk','m.google.com']
    logoUrl: { type: 'string', length: 500 },
    iconName: { type: 'string', length: 60 },
    color: { type: 'string', length: 20 },

    // ─── Cost / spend integration ─────────────────────────────────
    isPaidChannel: { type: 'boolean', default: false },
    costApiProvider: { type: 'string', length: 60 },                            // 'google_ads','meta_ads','linkedin_ads'
    costApiAccountId: { type: 'string', length: 200 },                          // external account id

    // ─── Aggregates (cached) ──────────────────────────────────────
    visitsLast30d: { type: 'integer', default: 0 },
    leadsLast30d: { type: 'integer', default: 0 },
    salesLast30d: { type: 'integer', default: 0 },
    revenueLast30d: { type: 'decimal', precision: 24, scale: 6 },
    costLast30d: { type: 'decimal', precision: 24, scale: 6 },
    roasLast30d: { type: 'decimal', precision: 9, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sourceKind', 'isActive'] },
    { columns: ['channelGroup'] },
  ]
}
