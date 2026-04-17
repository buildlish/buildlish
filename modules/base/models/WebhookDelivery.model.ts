import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'webhook_deliveries',
  timestamps: true,
  softDelete: false,
  audit: false,
  acl: false,
  multiTenant: false
})
export class WebhookDelivery extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Which webhook this delivery belongs to
    webhookId: { type: 'uuid', required: true, reference: { table: 'webhooks', field: 'id', onDelete: 'CASCADE' } },

    // Event info
    event: { type: 'string', required: true, length: 200 },  // e.g. "users:created"

    // Request
    requestUrl: { type: 'url', length: 1000 },
    requestHeaders: { type: 'json' },
    requestBody: { type: 'json' },

    // Response
    responseStatus: { type: 'integer' },
    responseHeaders: { type: 'json' },
    responseBody: { type: 'text' },

    // Execution
    duration: { type: 'integer' },  // ms
    status: {
      type: 'enum',
      enumName: 'webhook_delivery_status_enum',
      enum: ['pending', 'success', 'failed'],
      default: 'pending',
      required: true,
    },
    error: { type: 'text' },

    // Retry tracking
    attempt: { type: 'integer', default: 1 },
    nextRetryAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['webhookId'] },
    { columns: ['event'] },
    { columns: ['status'] },
    { columns: ['createdAt'] },
  ]

  static actions = {
    retry_delivery: {
      string: 'Retry',
      multi: true,
      confirm: 'Retry this failed delivery?',
      states: ['failed'],
      icon: 'refresh-cw',
    },
  }

  static async retry_delivery(ids: string[]): Promise<{ message: string }> {
    const { WebhookService } = await import('../services/WebhookService')
    let retried = 0
    for (const id of ids) {
      const delivery = await WebhookDelivery.findById(id) as any
      if (delivery && delivery.status === 'failed') {
        await WebhookService.retryDelivery(delivery)
        retried++
      }
    }
    return { message: `${retried} delivery(ies) re-queued` }
  }
}
