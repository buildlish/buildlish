import { BaseModel, Model } from '@buildlish/core'

/**
 * Delivery audit log for the event-driven webhook module
 * (WebhookSubscription + WebhookBridge).
 *
 * Renamed from `WebhookDelivery`/`webhook_deliveries` to avoid a
 * collision with the base module's legacy `WebhookDelivery` model,
 * which owns the `webhook_deliveries` table with an incompatible
 * schema (webhookId/requestUrl/… vs this module's subscriptionId/
 * url/…). Sharing the name silently shadowed base's model in the
 * registry and broke this module's delivery recording.
 */
@Model({
  tableName: 'webhook_event_deliveries',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class WebhookEventDelivery extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    subscriptionId: {
      type: 'uuid',
      required: true,
      references: { table: 'webhook_subscriptions', field: 'id', onDelete: 'CASCADE' },
    },

    event: { type: 'string', required: true, length: 200 },
    url: { type: 'string', required: true, length: 2000 },

    attempt: { type: 'integer', required: true, default: 1 },

    status: {
      type: 'enum',
      enumName: 'webhook_delivery_status_enum',
      enum: ['pending', 'success', 'failed', 'dead_letter'],
      required: true,
      default: 'pending',
    },

    httpStatus: { type: 'integer' },
    responseBody: { type: 'text' },
    errorMessage: { type: 'text' },

    requestBody: { type: 'text' },
    signature: { type: 'string', length: 256 },

    durationMs: { type: 'integer' },
    deliveredAt: { type: 'datetime', required: true },
  }

  static indexes = [
    { columns: ['subscriptionId'] },
    { columns: ['event'] },
    { columns: ['status'] },
    { columns: ['deliveredAt'] },
  ]
}
