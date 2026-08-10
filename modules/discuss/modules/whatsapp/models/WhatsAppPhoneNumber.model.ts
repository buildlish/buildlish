import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppPhoneNumber — 1:1 extension of a `discuss_channels` row
 * where `kind='whatsapp'`. We don't subclass the Channel table —
 * that would force every adapter to know about WhatsApp columns.
 * Instead this extension table holds the Meta-specific fields and
 * joins via `channelId`, exactly how Stripe's Connect data sits
 * alongside the generic Account model.
 *
 * One Channel = one phone number. A workspace can have many
 * WhatsApp channels (sales, support, brand-X, brand-Y) all under
 * the same Meta Business Account but each with their own
 * channel row.
 *
 * `displayPhoneNumber` is what users see on their phone
 * (`+966 50 000 0000` style). `phoneNumberId` is the Meta-side
 * id used in every API call.
 *
 * `qualityRating` reflects Meta's reputation score (GREEN /
 * YELLOW / RED) — set by the daily quality-sync job. Drives UI
 * warnings + agent guard-rails (auto-pause outbound when RED).
 */
@Model({
  tableName: 'wa_phone_numbers',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A WhatsApp Business phone number registered with Meta Cloud API.',
    module: 'discuss.whatsapp',
    nameField: 'displayPhoneNumber',
  },
})
export class WhatsAppPhoneNumber extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** Meta-issued ids — every Cloud API call needs these. */
    phoneNumberId: { type: 'string', length: 50, unique: true, required: true },
    wabaId: { type: 'string', length: 50, required: true, help: 'WhatsApp Business Account id.' },
    businessAccountId: { type: 'string', length: 50, help: 'Parent Meta Business Account id.' },

    displayPhoneNumber: { type: 'string', length: 30, required: true },
    verifiedName: { type: 'string', length: 150 },

    /** Meta-issued long-lived token. Encrypted at rest by the
     *  audit layer when `secret` type is enabled. */
    accessToken: { type: 'text', help: 'Long-lived system-user token.' },

    /** Webhook verification token — we challenge-respond with it on
     *  every Meta GET to confirm we own this endpoint. */
    webhookVerifyToken: { type: 'string', length: 100 },

    /** Webhook signature secret — used to verify `X-Hub-Signature-256`. */
    appSecret: { type: 'string', length: 100 },

    qualityRating: {
      type: 'enum',
      enumName: 'wa_quality_rating',
      enum: ['unknown', 'green', 'yellow', 'red'],
      default: 'unknown',
    },

    /** Messaging tier (1k, 10k, 100k, unlimited) — auto-graded by
     *  Meta based on delivery quality. Drives outbound rate limits. */
    messagingTier: {
      type: 'enum',
      enumName: 'wa_messaging_tier',
      enum: ['tier_1k', 'tier_10k', 'tier_100k', 'tier_unlimited'],
      default: 'tier_1k',
    },

    /** Meta-supported namespace for template names. Required when
     *  calling the templated-message endpoint. */
    templateNamespace: { type: 'string', length: 100 },

    /** Profile shown on the recipient's phone. About / address /
     *  email / website / vertical, plus avatar. Synced with Meta
     *  via the dedicated profile endpoint. */
    profile: { type: 'jsonb' },

    /** Cap on outbound per day — derived from Meta's tier. The
     *  dispatcher enforces this; over-limit messages queue. */
    dailyOutboundCap: { type: 'integer', default: 1000 },

    /** Daily counter — rolls over at midnight UTC. */
    outboundToday: { type: 'integer', default: 0 },

    /** When Meta last reported a quality update — drives the cron
     *  that polls the WABA quality endpoint. */
    qualityLastSyncedAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['phoneNumberId'], unique: true },
    { columns: ['wabaId'] },
    { columns: ['qualityRating'] },
  ]
}
