/**
 * Outbound webhook types.
 *
 * The engine here is transport-only — it does not own the subscription
 * or delivery audit storage. The hosting module (typically
 * `@buildlish/module-webhook`) registers a `WebhookSubscriptionResolver`
 * and a `WebhookDeliveryRecorder` via `initWebhooks(...)`.
 */

export type WebhookDeliveryStatus =
  | 'pending'
  | 'success'
  | 'failed'
  | 'dead_letter'

export interface WebhookSubscriptionRecord {
  id: string
  tenantId: string
  url: string
  events: string[]
  /** Raw secret used to HMAC-sign each delivery. Never sent over the wire. */
  secret: string
  /** Custom headers merged into the request (e.g. auth bearer for the receiver). */
  headers?: Record<string, string>
  active: boolean
  /** Max attempts including the first. Default 5. */
  maxAttempts?: number
  /** Per-call timeout in ms. Default 10_000. */
  timeoutMs?: number
}

export interface WebhookEvent {
  /** Domain event name — matches keys published on the eventBus, e.g. `invoice:paid`. */
  event: string
  tenantId: string
  userId?: string
  timestamp: Date
  data: any
}

export interface WebhookDeliveryAttempt {
  subscriptionId: string
  tenantId: string
  event: string
  url: string
  attempt: number
  status: WebhookDeliveryStatus
  httpStatus?: number
  responseBody?: string
  errorMessage?: string
  requestBody: string
  signature: string
  durationMs: number
  deliveredAt: Date
}

export type WebhookSubscriptionResolver = (
  event: WebhookEvent,
) => Promise<WebhookSubscriptionRecord[]>

export type WebhookDeliveryRecorder = (
  attempt: WebhookDeliveryAttempt,
) => Promise<void>

export interface InitWebhooksOptions {
  /** Look up subscriptions matching a published event (tenant + event filter). */
  resolveSubscriptions: WebhookSubscriptionResolver
  /** Persist a single delivery attempt to the audit log. */
  recordDelivery: WebhookDeliveryRecorder
  /** BullMQ queue name. Defaults to `webhook-deliveries`. */
  queueName?: string
  /** Worker concurrency. Defaults to 10. */
  concurrency?: number
  /** Inclusive list of event patterns to dispatch. Defaults to all (`*`). */
  events?: string[]
}

export interface WebhookDeliveryJob {
  subscriptionId: string
  tenantId: string
  event: string
  payload: any
  /** ISO timestamp of the originating event. */
  eventTimestamp: string
  /** Captured at enqueue time so a paused/edited subscription still uses the right values. */
  url: string
  secret: string
  headers?: Record<string, string>
  maxAttempts: number
  timeoutMs: number
  /** W3C traceparent of the originating event, for cross-service correlation. */
  traceparent?: string
}
