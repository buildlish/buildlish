/**
 * ChannelKindRegistry — the single source of truth for "what kinds
 * of channels can this workspace add?".
 *
 * Inspired by Respond.io's channel marketplace: every kind
 * self-describes its display metadata, supported capabilities,
 * setup instructions, and which adapter(s) can back it. The
 * AddChannelWizard reads this registry to render the catalog and
 * step the user through configuration.
 *
 * Dynamic channels: workspaces can register new kinds at runtime
 * (server hot-add) without touching the inbox UI. A plugin that
 * adds "Viber" support only needs to:
 *
 *   1. Implement a ChannelAdapter (server)
 *   2. Call ChannelKindRegistry.register({ code:'viber', ... })
 *   3. (Optional) Register a client extension via
 *      ChannelExtensionRegistry for kind-specific UI
 *
 * Nothing else changes — the inbox auto-includes the new kind in
 * the wizard, the rail, and the AI's graph context.
 */

export interface ChannelKindManifest {
  /** Stable identifier matching `Channel.kind`. */
  code: string
  /** Human-readable name shown in the wizard. */
  displayName: string
  /** lucide-react icon name (e.g. 'message-circle', 'mail'). */
  icon: string
  /** Brand color for chips, rail decorations, etc. */
  color: string
  /** Direction this kind supports — external (customer-facing),
   *  internal (team chat), or both. */
  direction: 'external' | 'internal' | 'both'
  /** One-line description shown in the wizard catalog. */
  description: string
  /** Adapter codes that can back this kind. Most kinds have ONE
   *  adapter; WhatsApp has two (composio + whatsapp_meta). */
  adapters: Array<{
    code: string
    label: string
    recommended?: boolean
    /** Webhook URL template — `{channelCode}` is substituted at
     *  display time. The wizard shows this so the user knows
     *  what to register with the provider. */
    webhookPathTemplate?: string
    /** Setup fields the adapter needs — same shape the adapter's
     *  setupSchema() returns. Wizard uses these to render the
     *  config step. */
    setupFields: Array<{
      key: string
      label: string
      type: 'string' | 'secret' | 'enum' | 'boolean' | 'number'
      required?: boolean
      enum?: string[]
      placeholder?: string
      help?: string
    }>
    /** Step-by-step instructions the wizard renders alongside
     *  the form. Markdown-friendly. */
    instructions?: string[]
  }>
  /** Documentation URL deep-linked from the wizard. */
  docsUrl?: string
  /** Capability hints for the UI — drives badge/affordance
   *  rendering before a channel is even added. */
  capabilities?: {
    send_text?: boolean
    send_media?: boolean
    buttons?: boolean
    templates?: boolean
    broadcast?: boolean
    consent_required?: boolean
  }
  /** Marketplace category — drives wizard grouping. */
  category: 'messaging' | 'email' | 'voice' | 'social' | 'internal' | 'custom'
  /** Higher = appears earlier in the wizard list. */
  sequence?: number
}

class Registry {
  private byCode = new Map<string, ChannelKindManifest>()

  register(kind: ChannelKindManifest): void {
    if (this.byCode.has(kind.code)) {
      // eslint-disable-next-line no-console
      console.warn(`[ChannelKindRegistry] overwriting kind "${kind.code}"`)
    }
    this.byCode.set(kind.code, kind)
  }

  get(code: string): ChannelKindManifest | null {
    return this.byCode.get(code) ?? null
  }

  all(): ChannelKindManifest[] {
    return Array.from(this.byCode.values()).sort(
      (a, b) => (b.sequence ?? 0) - (a.sequence ?? 0),
    )
  }

  byCategory(category: ChannelKindManifest['category']): ChannelKindManifest[] {
    return this.all().filter((k) => k.category === category)
  }
}

export const ChannelKindRegistry = new Registry()

/**
 * Seed the built-in kinds. Called from DiscussModule.initialize.
 * The Composio adapter backs most external channels; WhatsApp
 * adds its own Meta-direct adapter via the submodule's init.
 */
export function registerBuiltinChannelKinds(): void {
  // ── External (customer-facing) ────────────────────────────────
  ChannelKindRegistry.register({
    code: 'whatsapp',
    displayName: 'WhatsApp Business',
    icon: 'message-circle',
    color: '#25D366',
    direction: 'external',
    description: 'Two-way messaging on Meta Cloud API. Approved templates required after 24h.',
    category: 'messaging',
    sequence: 100,
    capabilities: { send_text: true, send_media: true, buttons: true, templates: true, broadcast: true, consent_required: true },
    docsUrl: 'https://developers.facebook.com/docs/whatsapp/cloud-api',
    adapters: [
      {
        code: 'whatsapp_meta',
        label: 'Meta Cloud API (recommended)',
        recommended: true,
        webhookPathTemplate: '/api/whatsapp/webhook/{channelCode}',
        setupFields: [
          { key: 'phoneNumberId', label: 'Phone number ID', type: 'string', required: true, placeholder: '123456789012345' },
          { key: 'wabaId', label: 'WhatsApp Business Account ID', type: 'string', required: true },
          { key: 'accessToken', label: 'Long-lived access token', type: 'secret', required: true },
          { key: 'webhookVerifyToken', label: 'Webhook verify token', type: 'string', required: true, help: 'Any random string — Meta will echo it back on the GET handshake.' },
          { key: 'appSecret', label: 'App secret', type: 'secret', required: false, help: 'Used to verify X-Hub-Signature-256.' },
        ],
        instructions: [
          'Create or pick a phone number in **Meta Business Suite → WhatsApp Manager**.',
          'Generate a long-lived system-user token with the `whatsapp_business_management` + `whatsapp_business_messaging` scopes.',
          'In Meta\'s app dashboard, set the webhook callback URL to the path shown below.',
          'Subscribe the WABA to the `messages` field.',
        ],
      },
      {
        code: 'composio',
        label: 'Composio bridge (faster start)',
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=whatsapp',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'identifier', label: 'Display phone number', type: 'string', required: true, placeholder: '+966500000000' },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'slack',
    displayName: 'Slack',
    icon: 'hash',
    color: '#4A154B',
    direction: 'both',
    description: 'Internal team chat or customer support via Slack Connect.',
    category: 'messaging',
    sequence: 90,
    capabilities: { send_text: true, send_media: true, buttons: true, broadcast: false },
    adapters: [
      {
        code: 'composio',
        label: 'Composio bridge',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=slack',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'workspaceId', label: 'Slack workspace ID', type: 'string', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'telegram',
    displayName: 'Telegram',
    icon: 'send',
    color: '#0088CC',
    direction: 'external',
    description: 'Bot-style messaging with inline keyboards and large media.',
    category: 'messaging',
    sequence: 85,
    capabilities: { send_text: true, send_media: true, buttons: true },
    adapters: [
      {
        code: 'composio',
        label: 'Composio bridge',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=telegram',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'botToken', label: 'Bot token (from @BotFather)', type: 'secret', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'instagram',
    displayName: 'Instagram DM',
    icon: 'at-sign',
    color: '#E4405F',
    direction: 'external',
    description: 'Direct messages on Instagram Business accounts.',
    category: 'social',
    sequence: 80,
    capabilities: { send_text: true, send_media: true, broadcast: false },
    adapters: [
      {
        code: 'composio',
        label: 'Composio bridge',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=instagram',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'pageId', label: 'Facebook page ID linked to Instagram', type: 'string', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'messenger',
    displayName: 'Facebook Messenger',
    icon: 'message-square',
    color: '#0084FF',
    direction: 'external',
    description: 'Messenger DMs on a Facebook Page.',
    category: 'social',
    sequence: 75,
    capabilities: { send_text: true, send_media: true, buttons: true },
    adapters: [
      {
        code: 'composio',
        label: 'Composio bridge',
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=messenger',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'pageId', label: 'Facebook page ID', type: 'string', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'email',
    displayName: 'Email',
    icon: 'mail',
    color: '#64748B',
    direction: 'external',
    description: 'Inbound + outbound email via IMAP/SMTP or a Composio mailbox.',
    category: 'email',
    sequence: 70,
    capabilities: { send_text: true, send_media: true },
    adapters: [
      {
        code: 'composio',
        label: 'Composio mailbox',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=email',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'fromAddress', label: 'From address', type: 'string', required: true, placeholder: 'support@example.com' },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'sms',
    displayName: 'SMS',
    icon: 'phone',
    color: '#F59E0B',
    direction: 'external',
    description: 'Plain SMS via Twilio or Composio.',
    category: 'messaging',
    sequence: 60,
    capabilities: { send_text: true },
    adapters: [
      {
        code: 'composio',
        label: 'Composio (Twilio behind the scenes)',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/composio?channel={channelCode}&kind=sms',
        setupFields: [
          { key: 'composioConnectionId', label: 'Composio connection ID', type: 'string', required: true },
          { key: 'fromNumber', label: 'From number', type: 'string', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'web_chat',
    displayName: 'Website chat',
    icon: 'globe',
    color: '#7C3AED',
    direction: 'external',
    description: 'Embeddable chat widget for the website.',
    category: 'messaging',
    sequence: 55,
    capabilities: { send_text: true, send_media: true },
    adapters: [
      {
        code: 'web_chat',
        label: 'Web chat (built-in)',
        recommended: true,
        webhookPathTemplate: '/api/discuss/web/{channelCode}',
        setupFields: [
          { key: 'allowedOrigins', label: 'Allowed origins (CSV)', type: 'string', required: true, placeholder: 'https://example.com' },
          { key: 'brand', label: 'Display name', type: 'string', required: false },
        ],
      },
    ],
  })

  // ── Internal ──────────────────────────────────────────────────
  ChannelKindRegistry.register({
    code: 'internal_team',
    displayName: 'Internal team room',
    icon: 'hash',
    color: '#6366F1',
    direction: 'internal',
    description: 'Slack-style team room for internal coordination.',
    category: 'internal',
    sequence: 50,
    capabilities: { send_text: true, send_media: true, buttons: true },
    adapters: [
      {
        code: 'internal',
        label: 'Built-in',
        recommended: true,
        setupFields: [
          { key: 'name', label: 'Room name', type: 'string', required: true },
        ],
      },
    ],
  })

  ChannelKindRegistry.register({
    code: 'internal_dm',
    displayName: 'Internal direct message',
    icon: 'at-sign',
    color: '#6366F1',
    direction: 'internal',
    description: '1:1 messaging between internal users.',
    category: 'internal',
    sequence: 45,
    adapters: [
      {
        code: 'internal',
        label: 'Built-in',
        recommended: true,
        setupFields: [],
      },
    ],
  })

  // ── Custom — generic webhook ─────────────────────────────────
  ChannelKindRegistry.register({
    code: 'custom',
    displayName: 'Custom (webhook)',
    icon: 'puzzle',
    color: '#94A3B8',
    direction: 'external',
    description: 'Any service that can POST to a webhook and accept a POST callback — fits anything not on this list.',
    category: 'custom',
    sequence: 10,
    capabilities: { send_text: true, send_media: true },
    adapters: [
      {
        code: 'custom_webhook',
        label: 'Generic webhook',
        recommended: true,
        webhookPathTemplate: '/api/discuss/webhook/custom_webhook?channel={channelCode}',
        setupFields: [
          { key: 'sendUrl', label: 'Outbound URL', type: 'string', required: true, placeholder: 'https://your-service.com/inbox' },
          { key: 'secret', label: 'Shared secret (X-Discuss-Signature)', type: 'secret', required: false },
          { key: 'authHeader', label: 'Authorization header value', type: 'secret', required: false, placeholder: 'Bearer xxx' },
        ],
        instructions: [
          'Configure your service to POST inbound messages to the URL shown below.',
          'Discuss will POST your **outbound URL** when an outbound message needs to be delivered.',
          'Both directions use `{ conversationId, externalConversationId, body, attachments, authorExternalId, authorDisplay }` JSON.',
          'When **shared secret** is set, every inbound payload must include `X-Discuss-Signature` (HMAC-SHA256(secret, raw_body)).',
        ],
      },
    ],
  })
}
