import { BaseModel, Model } from '@buildlish/core'

/**
 * WebWidgetConnection — 1:1 extension of a `discuss_channels` row
 * where `kind='web_chat'`. Configures the embeddable website chat
 * widget (Chatwoot's flagship channel).
 *
 * `websiteToken` is the public id baked into the embed snippet and
 * used in every widget API call. `allowedOrigins` gates CORS so a
 * token can't be embedded on an unauthorised domain. `hmacToken`
 * optionally verifies a logged-in visitor's identity (identity
 * validation, Chatwoot-style).
 */
@Model({
  tableName: 'web_widget_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Website chat widget configuration for a Discuss channel.',
    module: 'discuss.web_widget',
    nameField: 'websiteToken',
  },
})
export class WebWidgetConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    /** Public token in the embed snippet + widget API calls. */
    websiteToken: { type: 'string', length: 80, unique: true, required: true },
    /** Domains allowed to embed this widget (CORS allow-list). */
    allowedOrigins: { type: 'jsonb', help: 'Array of origins, e.g. ["https://example.com"]. ["*"] allows any.' },
    /** Optional HMAC for verified visitor identity. */
    hmacToken: { type: 'string', length: 200 },

    // ── Appearance ──
    widgetColor: { type: 'string', length: 16, default: '#7C3AED' },
    welcomeTitle: { type: 'string', length: 150, default: 'Chat with us' },
    welcomeTagline: { type: 'string', length: 250 },
    position: {
      type: 'enum',
      enumName: 'web_widget_position',
      enum: ['left', 'right'],
      default: 'right',
    },
    launcherTitle: { type: 'string', length: 80, default: 'Chat' },

    /** Optional pre-chat form spec: [{ name, label, type, required }]. */
    preChatForm: { type: 'jsonb' },
    /** Auto-reply shown immediately when a visitor opens the widget. */
    greeting: { type: 'text' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['websiteToken'], unique: true },
  ]
}
