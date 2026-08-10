import { BaseModel, Model } from '@buildlish/core'

/**
 * Channel — a connected message transport.
 *
 * One row per channel the workspace exchanges messages over.
 * External channels (WhatsApp, Slack, Telegram, Instagram, Email,
 * SMS, web widget) and internal channels (team rooms, DMs) share
 * the schema — they differ in `kind` + `direction` + which adapter
 * handles them.
 *
 * `config` is adapter-specific (phone number id, OAuth tokens,
 * webhook secret). NEVER returned to clients — the route layer
 * strips it. The audit log records who edited it.
 *
 * `aiAgentCode` is the default agent that runs on inbound
 * messages. Channels without an agent stay quiet — humans handle
 * them. Channels with one get auto-draft + auto-classify behaviour.
 */
@Model({
  tableName: 'discuss_channels',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A connected message transport — WhatsApp / Slack / email / internal team / etc.',
    module: 'discuss',
    nameField: 'name',
    summaryFields: ['code', 'kind', 'direction', 'isActive'],
  },
})
export class Channel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 100, unique: true, required: true, help: 'Stable identifier — `whatsapp_main`, `slack_sales`.' },
    name: { type: 'string', length: 150, required: true },
    description: { type: 'text' },

    kind: {
      type: 'enum',
      enumName: 'discuss_channel_kind',
      enum: [
        'whatsapp', 'slack', 'telegram', 'instagram', 'messenger',
        'facebook', 'tiktok', 'line', 'twitter',
        'email', 'sms', 'web_chat', 'voice', 'api',
        'internal_team', 'internal_dm', 'custom',
      ],
      required: true,
    },

    direction: {
      type: 'enum',
      enumName: 'discuss_channel_direction',
      enum: ['external', 'internal', 'both'],
      default: 'external',
    },

    /** Adapter code — matches what `AdapterRegistry.register()`
     *  used as the identifier. Lets multiple adapter implementations
     *  exist per kind (Meta Cloud API vs Twilio for WhatsApp). */
    adapter: { type: 'string', length: 100, required: true },

    /** Adapter-specific configuration. Strip on response. */
    config: { type: 'jsonb', help: 'Adapter-specific config. STRIPPED FROM API RESPONSES.' },

    /** Default owning team — new conversations on this channel
     *  start assigned here unless rules override. */
    teamId: { type: 'uuid', reference: { table: 'discuss_teams', onDelete: 'SET NULL' } },

    /** Default agent on incoming messages. NULL means humans-only. */
    aiAgentCode: { type: 'string', length: 100 },

    /** Capabilities reported by the adapter — what the channel
     *  supports. UI uses this to hide buttons that wouldn't work
     *  (e.g. no buttons in plain SMS). */
    capabilities: { type: 'jsonb', help: '{ send_text, send_media, buttons, reactions, threads, read_receipts }' },

    /** Whether outbound from this channel requires human review.
     *  Default ON for external — agent drafts, human approves. */
    requireApproval: { type: 'boolean', default: true },

    /** Brand presented to the recipient (display name, avatar URL).
     *  Lets one workspace run multiple WhatsApp numbers branded as
     *  different products without separate adapters. */
    brand: { type: 'jsonb' },

    // ── Connection state machine ──────────────────────────────
    // Lifecycle of the integration with the upstream provider.
    // Mirrors what Respond.io / Intercom show in the channel list:
    //
    //   draft         — created, not yet configured
    //   configuring   — config saved, awaiting handshake
    //   verifying     — webhook check in progress
    //   connected     — healthy
    //   needs_reauth  — token expired or revoked
    //   error         — last health check failed
    //   paused        — user manually paused outbound
    //   disconnected  — config removed, not deleted (lets the
    //                    user retain history without sending)
    connectionStatus: {
      type: 'enum',
      enumName: 'discuss_channel_connection_status',
      enum: ['draft', 'configuring', 'verifying', 'connected', 'needs_reauth', 'error', 'paused', 'disconnected'],
      default: 'draft',
    },
    /** Last status flip — drives the "Last health check 4m ago"
     *  badge in the inbox sidebar. */
    connectionCheckedAt: { type: 'datetime' },
    /** Human-readable detail when connectionStatus is error /
     *  needs_reauth. UI shows this verbatim. */
    connectionMessage: { type: 'text' },

    /** Outbound rate cap PER MINUTE — adapters that surface a tier
     *  (WhatsApp, Twilio) populate this. Dispatcher checks before
     *  send and queues overflow. */
    rateLimitPerMinute: { type: 'integer' },

    /** Auto-derived webhook path — what the wizard tells the user
     *  to paste into the provider's webhook settings. Computed at
     *  channel create from the adapter's webhookPathTemplate. */
    webhookPath: { type: 'string', length: 300 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['direction'] },
    { columns: ['adapter'] },
    { columns: ['connectionStatus'] },
    { columns: ['isActive'] },
  ]
}
