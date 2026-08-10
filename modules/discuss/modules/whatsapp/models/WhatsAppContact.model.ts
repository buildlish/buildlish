import { BaseModel, Model } from '@buildlish/core'

/**
 * WhatsAppContact — per-channel profile cache for a peer.
 *
 * Meta exposes contact details (profile name, business profile,
 * verified status) via the contacts endpoint. We cache them
 * locally so the inbox can render a richer card without an extra
 * round-trip per render.
 *
 * One row per (channelId, waId). The InboxRouter upserts on every
 * inbound — name changes get tracked over time via the audit log.
 *
 * `consentStatus` tracks marketing-opt-in for the 1:1 chat.
 * Outbound marketing templates check this before send.
 */
@Model({
  tableName: 'wa_contacts',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A WhatsApp peer\'s cached profile + consent state.',
    module: 'discuss.whatsapp',
    nameField: 'profileName',
  },
})
export class WhatsAppContact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** Meta-side identifier — the wa_id (E.164 without the +). */
    waId: { type: 'string', length: 30, required: true },

    /** Profile display name (user-controlled, can change). */
    profileName: { type: 'string', length: 150 },

    /** True when the user has a verified WhatsApp Business
     *  Account. Drives small badges in the UI. */
    isBusiness: { type: 'boolean', default: false },

    /** Cached business profile JSON when isBusiness=true. */
    businessProfile: { type: 'jsonb' },

    /** Marketing-consent state. Defaults to unknown — flips to
     *  opt_in when the user sends us a message (implicit
     *  consent), or opt_out when they reply STOP. */
    consentStatus: {
      type: 'enum',
      enumName: 'wa_consent_status',
      enum: ['unknown', 'opt_in', 'opt_out'],
      default: 'unknown',
    },
    /** When consent was last updated. */
    consentUpdatedAt: { type: 'datetime' },

    /** Cross-link to the workspace contact model when known. The
     *  AI's contact-matching skill populates this. */
    contactId: { type: 'uuid' },

    /** Cached locale Meta reports — drives template-language pick. */
    locale: { type: 'string', length: 10 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId', 'waId'], unique: true },
    { columns: ['contactId'] },
    { columns: ['consentStatus'] },
  ]
}
