import { BaseModel, Model } from '@buildlish/core'

/**
 * UtmMedium — the *how* of the traffic: 'cpc', 'organic', 'email',
 * 'social', 'referral', 'banner', 'video', 'sms'. Mediums are
 * source-independent and reusable.
 */
@Model({
  tableName: 'ops_utm_mediums',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class UtmMedium extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // 'cpc','organic','email','social','referral'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    mediumKind: {
      type: 'enum',
      enumName: 'ops_utm_medium_kind_enum',
      enum: ['paid_per_click', 'paid_per_impression', 'paid_per_conversion', 'organic', 'email', 'social', 'referral', 'display_banner', 'video_ad', 'native_ad', 'affiliate', 'sms_push', 'qr_offline', 'tv_radio', 'podcast', 'print', 'other'],
      required: true,
      default: 'other',
    },
    channelGroup: {
      type: 'enum',
      enumName: 'ops_utm_channel_group_enum',
      enum: ['paid_search', 'organic_search', 'paid_social', 'organic_social', 'email', 'referral', 'display', 'direct', 'affiliate', 'video', 'offline', 'partner', 'other'],
      default: 'other',
    },

    isPaid: { type: 'boolean', default: false },
    isTrackable: { type: 'boolean', default: true },                            // direct vs trackable origin

    aliases: { type: 'jsonb' },                                                 // ['ppc','paid','adwords']
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 20 },

    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['mediumKind', 'isActive'] },
    { columns: ['channelGroup'] },
  ]
}
