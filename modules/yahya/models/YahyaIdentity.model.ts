import { BaseModel, Model } from '@buildlish/core'

/**
 * YahyaIdentity — the link from a messaging platform user to a
 * Buildlish user (P1, the security primitive everything else hangs on).
 *
 * No agent runs with the inbound channel user's privileges until a
 * row here exists, was created by an authenticated Buildlish session,
 * and is currently active. Display-name matching is *not* sufficient:
 * the `externalId` is whatever Slack/WhatsApp/etc. say is unique and
 * stable (Slack user id, WhatsApp phone number, Telegram user id).
 *
 * Pairing flow:
 *   1. Buildlish user (logged in to the web app) clicks "link my Slack"
 *   2. Backend creates a one-time `pairingToken`
 *   3. User DMs the bot the token from their Slack account
 *   4. Webhook handler matches the token → fills in `externalId` and
 *      flips `verifiedAt`. The row was created under the Buildlish
 *      user's session so there's no spoofable middle step.
 */
@Model({
  tableName: 'yahya_identities',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Verified link between a messaging-platform user id and a Buildlish user. Without one, agents stay read-only.',
    module: 'yahya',
    nameField: 'externalDisplayName',
    summaryFields: ['userId', 'channelId', 'externalDisplayName', 'verifiedAt'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class YahyaIdentity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: { type: 'uuid', required: true, reference: { table: 'yahya_channels', onDelete: 'CASCADE' } },
    userId: { type: 'uuid', required: true, reference: { table: 'users', onDelete: 'CASCADE' } },

    externalId: { type: 'string', required: true, length: 200, help: 'Platform-stable user id (Slack user, WhatsApp phone, etc.)' },
    externalDisplayName: { type: 'string', length: 200, help: 'Cached display name for UX; identity decisions never key off this.' },

    /** Set only after the pairing token round-trip completes. Null = unverified. */
    verifiedAt: { type: 'timestamptz' },

    /** One-time token used during pairing. Wiped after verification succeeds. */
    pairingToken: { type: 'string', length: 100 },
    pairingExpiresAt: { type: 'timestamptz' },

    /** Optional persona override — when set, this identity always operates
     *  under the named persona regardless of the user's app session. */
    personaCode: { type: 'string', length: 100 },

    /** Disabled identities still appear in the audit log but cannot run any
     *  agent. Used to revoke channel access without deleting history. */
    isActive: { type: 'boolean', default: true },
    lastSeenAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['channelId', 'externalId'], unique: true },
    { columns: ['userId'] },
    { columns: ['verifiedAt'] },
  ]
}
