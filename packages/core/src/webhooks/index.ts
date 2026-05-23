/**
 * Outbound webhooks — transport engine.
 *
 *   initWebhooks({
 *     resolveSubscriptions: (event) => WebhookSubscription.findMatching(event),
 *     recordDelivery:        (attempt) => WebhookDelivery.log(attempt),
 *   })
 *
 * After init, every event published via `eventBus.publish()` that has a
 * `tenantId` triggers a lookup → enqueue → HMAC-signed POST with
 * exponential backoff and dead-letter on exhaustion. Receivers verify
 * via `verifySignature(rawBody, header, secret)`.
 *
 * Storage of subscriptions and the delivery audit log lives in the
 * `@buildlish/module-webhook` module, not in core.
 */
export { initWebhooks, shutdownWebhooks, isWebhooksInitialized } from './WebhookDispatcher'
export { sendWebhook } from './WebhookSender'
export type { WebhookSendResult } from './WebhookSender'
export { signPayload, verifySignature } from './signer'
export type { SignedPayload } from './signer'
export type {
  WebhookEvent,
  WebhookSubscriptionRecord,
  WebhookSubscriptionResolver,
  WebhookDeliveryRecorder,
  WebhookDeliveryAttempt,
  WebhookDeliveryStatus,
  WebhookDeliveryJob,
  InitWebhooksOptions,
} from './types'
