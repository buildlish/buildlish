import { BaseModel, Model } from '@buildlish/core'

/**
 * TwitterConnection — 1:1 extension of a `discuss_channels` row
 * where `kind='twitter'`. Holds the X/Twitter app + user
 * credentials for DMs and mentions.
 *
 * Note: X's API access is tiered/paid; the adapter is built to the
 * documented Account Activity + DM endpoints but can only be
 * exercised on an account with the appropriate API tier.
 */
@Model({
  tableName: 'twitter_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'X / Twitter app + user credentials for a DM/mentions channel.',
    module: 'discuss.twitter',
    nameField: 'screenName',
  },
})
export class TwitterConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    /** The connected profile. */
    profileId: { type: 'string', length: 60, required: true },
    screenName: { type: 'string', length: 120 },

    // ── App (consumer) credentials — used for CRC + OAuth1 signing ──
    apiKey: { type: 'string', length: 120 },
    apiSecret: { type: 'string', length: 200 },

    // ── User (access) credentials ──
    accessToken: { type: 'text' },
    accessTokenSecret: { type: 'text' },
    /** App-only bearer for v2 reads where allowed. */
    bearerToken: { type: 'text' },

    /** Whether to also ingest @mentions (tweets), not just DMs. */
    tweetsEnabled: { type: 'boolean', default: false },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['profileId'] },
  ]
}
