import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'webhook_subscriptions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class WebhookSubscription extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Destination
    url: { type: 'string', required: true, length: 2000 },

    // Event filter — array of event names like ["invoice:paid", "order:created"].
    // Use ["*"] to subscribe to every event for the tenant.
    events: { type: 'jsonb', required: true, default: '[]' },

    // HMAC secret. Generated on create if not provided.
    secret: { type: 'password', required: true },

    // Optional custom headers (e.g. auth bearer for the receiver).
    headers: { type: 'jsonb' },

    active: { type: 'boolean', default: true, required: true },

    // Retry / timeout policy
    maxAttempts: { type: 'integer', default: 5 },
    timeoutMs: { type: 'integer', default: 10000 },

    // Denormalized health stats
    lastDeliveredAt: { type: 'datetime' },
    lastStatus: { type: 'string', length: 20 },
    successCount: { type: 'integer', default: 0 },
    failureCount: { type: 'integer', default: 0 },
  }

  static indexes = [
    { columns: ['active'] },
    { columns: ['url'] },
  ]

  static actions = {
    activate: { label: 'Activate', method: 'activate', multi: true },
    deactivate: { label: 'Deactivate', method: 'deactivate', multi: true },
    rotateSecret: { label: 'Rotate Secret', method: 'rotateSecret', confirm: 'Generate a new signing secret? Receivers will need to update.', multi: false },
    testFire: { label: 'Send Test Event', method: 'testFire', multi: false },
  }

  static async activate(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) await WebhookSubscription.update(id, { active: true })
    return { message: `${ids.length} subscription(s) activated` }
  }

  static async deactivate(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) await WebhookSubscription.update(id, { active: false })
    return { message: `${ids.length} subscription(s) deactivated` }
  }

  static async rotateSecret(ids: string[]): Promise<{ message: string }> {
    const { randomBytes } = await import('crypto')
    const id = ids[0]
    if (!id) throw new Error('Subscription ID required')
    const secret = randomBytes(32).toString('hex')
    await WebhookSubscription.update(id, { secret })
    return { message: 'Secret rotated' }
  }

  static async testFire(ids: string[]): Promise<{ message: string }> {
    const { eventBus } = await import('@buildlish/core')
    const id = ids[0]
    if (!id) throw new Error('Subscription ID required')
    const sub = await WebhookSubscription.findById(id) as any
    if (!sub) throw new Error('Subscription not found')
    await eventBus.publish('webhook:test', { subscriptionId: sub.id, url: sub.url }, { tenantId: sub.tenantId })
    return { message: 'Test event published — check delivery log' }
  }
}
