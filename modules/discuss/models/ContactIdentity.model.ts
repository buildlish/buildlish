import { BaseModel, Model } from '@buildlish/core'

/**
 * ContactIdentity — the universal bridge between an external
 * channel handle and a unified Contact.
 *
 * This is Discuss's version of Chatwoot's `ContactInbox`: the one
 * idea that turns "many channels" into "one customer". Every
 * person who messages us on any channel has a channel-specific
 * handle — a WhatsApp phone, a Slack user id, an email address, a
 * Telegram user id. That handle is the `sourceId`. We map each
 * `(channelId, sourceId)` to a single `contactId` in the shared
 * `contacts` table so the same human across WhatsApp + email + SMS
 * resolves to ONE contact with ONE history.
 *
 * Lookup order at resolve time (see ContactResolver):
 *   1. exact (channelId, sourceId)        — same handle, same channel
 *   2. cross-channel by email / phone     — same person, other channel
 *   3. create a fresh Contact + identity  — genuinely new
 *
 * `sourceId` mirrors Chatwoot's source_id semantics: the value is
 * channel-native and unique within the channel. The unique index
 * on (channelId, sourceId) makes inbound resolution idempotent.
 */
@Model({
  tableName: 'discuss_contact_identities',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Maps a channel-native handle (phone / email / slack id) to a unified Contact.',
    module: 'discuss',
    nameField: 'displayName',
    summaryFields: ['kind', 'sourceId', 'contactId', 'verified'],
  },
})
export class ContactIdentity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    /** The unified contact this handle belongs to. Points at the
     *  shared `contacts` table (contacts module). NULL only when
     *  the contacts module is disabled — the identity still dedupes
     *  inbound on its own. */
    contactId: { type: 'uuid', help: 'FK → contacts.id (resolved lazily; contacts module owns the table).' },

    /** Channel-native handle. WhatsApp/SMS: E.164 phone. Email:
     *  the address. Slack/Telegram/Instagram: the platform user id.
     *  Unique within a channel. */
    sourceId: { type: 'string', length: 250, required: true },

    /** Denormalised channel kind — lets the resolver find the same
     *  person on a DIFFERENT channel of the same kind (e.g. two
     *  WhatsApp numbers) without joining discuss_channels. */
    kind: { type: 'string', length: 40 },

    displayName: { type: 'string', length: 200 },
    avatarUrl: { type: 'string', length: 1000 },

    /** Best-effort normalised contact points captured at resolve
     *  time — drive cross-channel unification. */
    email: { type: 'email' },
    phone: { type: 'phone' },

    /** Whether the handle is provably owned by the contact
     *  (HMAC-verified widget, OTP, OAuth). Chatwoot's hmac_verified. */
    verified: { type: 'boolean', default: false },

    lastSeenAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    // Idempotency + the primary lookup key.
    { columns: ['channelId', 'sourceId'], unique: true },
    // "Give me every channel handle for this contact."
    { columns: ['contactId'] },
    // Cross-channel unification probes.
    { columns: ['email'] },
    { columns: ['phone'] },
    { columns: ['kind'] },
  ]
}
