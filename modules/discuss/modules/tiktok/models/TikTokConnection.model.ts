import { BaseModel, Model } from '@buildlish/core'

/**
 * TikTokConnection — 1:1 extension of a `discuss_channels` row
 * where `kind='tiktok'`. Same inheritance pattern as
 * WhatsAppPhoneNumber / MetaConnection: the generic Channel stays
 * platform-agnostic; TikTok's OAuth credentials live here.
 *
 * TikTok Business Messaging uses OAuth 2.0 with refreshable tokens
 * (access token ~24h, refresh token ~365d), so we store both plus
 * their expiries and let a refresh job rotate them before they
 * lapse — driving the channel's `needs_reauth` state when they do.
 */
@Model({
  tableName: 'tiktok_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'TikTok Business account credentials for a Discuss channel.',
    module: 'discuss.tiktok',
    nameField: 'displayName',
    summaryFields: ['businessId', 'isActive'],
  },
})
export class TikTokConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** TikTok Business / advertiser account id messages scope to. */
    businessId: { type: 'string', length: 80, required: true },
    displayName: { type: 'string', length: 200 },

    /** App credentials issued in the TikTok for Developers console. */
    appId: { type: 'string', length: 80 },
    appSecret: { type: 'string', length: 200 },

    /** OAuth tokens. Access ~24h, refresh ~365d — rotated by the
     *  refresh job before expiry. */
    accessToken: { type: 'text' },
    refreshToken: { type: 'text' },
    accessTokenExpiresAt: { type: 'datetime' },
    refreshTokenExpiresAt: { type: 'datetime' },

    /** Shared secret used to verify the webhook signature header. */
    webhookSecret: { type: 'string', length: 200 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['businessId'] },
  ]
}
