import { BaseModel, Model } from '@buildlish/core'

/**
 * MetaConnection — 1:1 extension of a `discuss_channels` row for
 * any Meta Graph–backed channel (Messenger, Instagram, Facebook
 * Page). Same inheritance pattern as WhatsAppPhoneNumber extends
 * the channel: the generic Channel table stays platform-agnostic;
 * the Meta-specific credentials live here and join via `channelId`.
 *
 * The three Meta children (messenger / instagram / facebook) all
 * share this table — they differ only in `platform` and which
 * fields they populate (Instagram needs `igBusinessId`; Page feed
 * doesn't). That's the "inherit from meta" contract: one shared
 * credential model, one shared adapter base, one shared webhook.
 *
 * Meta delivers Messenger + Instagram + Page events to the SAME
 * app webhook, distinguished by the payload's top-level `object`
 * field — so `appSecret` + `webhookVerifyToken` are reused across
 * the family.
 */
@Model({
  tableName: 'meta_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Meta Graph credentials for a Messenger / Instagram / Facebook Page channel.',
    module: 'discuss.meta',
    nameField: 'pageName',
    summaryFields: ['platform', 'pageId', 'igBusinessId', 'isActive'],
  },
})
export class MetaConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** Which Meta surface this connection drives. */
    platform: {
      type: 'enum',
      enumName: 'meta_platform',
      enum: ['messenger', 'instagram', 'facebook'],
      required: true,
    },

    /** Facebook Page id — the unit Meta scopes messaging + feed to.
     *  Present for all three (Instagram messaging rides a linked
     *  Page). */
    pageId: { type: 'string', length: 60, required: true },
    pageName: { type: 'string', length: 200 },

    /** Page access token — used as the bearer on every Graph call.
     *  Long-lived (60d) or never-expiring system-user token. */
    pageAccessToken: { type: 'text', help: 'Long-lived Page access token.' },

    /** Instagram-only: the IG Business Account id linked to the
     *  Page. NULL for messenger / facebook. */
    igBusinessId: { type: 'string', length: 60 },
    igUsername: { type: 'string', length: 120 },

    /** App-level secrets, shared across the Meta family. */
    appId: { type: 'string', length: 60 },
    appSecret: { type: 'string', length: 120, help: 'Verifies X-Hub-Signature-256.' },
    webhookVerifyToken: { type: 'string', length: 120, help: 'Echoed on the GET hub.challenge handshake.' },

    /** Token lifecycle — drives the needs_reauth connection state. */
    tokenExpiresAt: { type: 'datetime' },

    /** Subscribed webhook fields (messages, messaging_postbacks,
     *  feed, comments, mentions …). */
    subscribedFields: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['pageId'] },
    { columns: ['igBusinessId'] },
    { columns: ['platform'] },
  ]
}
