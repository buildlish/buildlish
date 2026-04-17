import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'webhooks',
  timestamps: true,
  softDelete: false,
  audit: true,
  acl: false,
  multiTenant: false
})
export class Webhook extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    url: { type: 'url', required: true, length: 1000 },

    // Which events to subscribe to (glob patterns: "users:created", "*:updated", "crm_leads:*")
    events: { type: 'json', required: true },

    // Security
    secret: { type: 'string', length: 255 },  // HMAC-SHA256 signing key
    headers: { type: 'json' },                 // Custom HTTP headers to include

    // Behavior
    isActive: { type: 'boolean', default: true },
    maxRetries: { type: 'integer', default: 3 },
    retryDelay: { type: 'integer', default: 5000 },  // ms
    timeoutMs: { type: 'integer', default: 30000 },  // request timeout

    // Optional filtering — domain expression to filter which records trigger the webhook
    // e.g. [['status', '=', 'confirmed']] — only fire for records matching this condition
    domain: { type: 'json' },

    // Stats (updated by WebhookService)
    lastTriggeredAt: { type: 'timestamptz' },
    lastStatus: { type: 'integer' },  // Last HTTP status code
    successCount: { type: 'integer', default: 0 },
    failCount: { type: 'integer', default: 0 },

    // Metadata
    description: { type: 'text' },
    module: { type: 'string', length: 100 },  // Optional: which module owns this webhook
    companyId: { type: 'uuid' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['isActive'] },
    { columns: ['module'] },
  ]

  static actions = {
    toggle_active: {
      string: 'Toggle Active',
      multi: true,
      icon: 'toggle-left',
    },
    test_webhook: {
      string: 'Test Webhook',
      multi: false,
      icon: 'send',
      confirm: 'Send a test payload to this webhook?',
    },
  }

  static async toggle_active(ids: string[]): Promise<{ message: string }> {
    let toggled = 0
    for (const id of ids) {
      const webhook = await Webhook.findById(id) as any
      if (webhook) {
        await Webhook.update(id, { isActive: !webhook.isActive })
        toggled++
      }
    }
    return { message: `${toggled} webhook(s) toggled` }
  }

  static async test_webhook(ids: string[]): Promise<{ message: string }> {
    // Import dynamically to avoid circular deps
    const { WebhookService } = await import('../services/WebhookService')
    for (const id of ids) {
      await WebhookService.sendTestEvent(id)
    }
    return { message: `Test event sent to ${ids.length} webhook(s)` }
  }
}
