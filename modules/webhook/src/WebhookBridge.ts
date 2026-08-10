import {
  initWebhooks,
  TenantContext,
  logger,
  type WebhookEvent,
  type WebhookSubscriptionRecord,
  type WebhookDeliveryAttempt,
} from '@buildlish/core'
import { WebhookSubscription } from '../models/WebhookSubscription.model'
import { WebhookEventDelivery } from '../models/WebhookDelivery.model'

/**
 * Wire the core webhook dispatcher to the WebhookSubscription /
 * WebhookDelivery models. Idempotent. Called once during module init.
 */
export function startWebhookBridge(): void {
  initWebhooks({
    resolveSubscriptions: async (event: WebhookEvent): Promise<WebhookSubscriptionRecord[]> => {
      // Run inside the tenant context so multi-tenant row filtering applies.
      return TenantContext.runAsync({ tenantId: event.tenantId }, async () => {
        const rows = await WebhookSubscription.findAll<any>({
          where: { active: true },
          limit: 500,
        })

        const matches: WebhookSubscriptionRecord[] = []
        for (const row of rows) {
          const events: string[] = Array.isArray(row.events) ? row.events : []
          const subscribed = events.includes('*') || events.includes(event.event)
          if (!subscribed) continue
          matches.push({
            id: row.id,
            tenantId: row.tenantId || event.tenantId,
            url: row.url,
            events,
            secret: row.secret,
            headers: row.headers || undefined,
            active: !!row.active,
            maxAttempts: row.maxAttempts ?? undefined,
            timeoutMs: row.timeoutMs ?? undefined,
          })
        }
        return matches
      })
    },

    recordDelivery: async (attempt: WebhookDeliveryAttempt): Promise<void> => {
      await TenantContext.runAsync({ tenantId: attempt.tenantId }, async () => {
        try {
          await WebhookEventDelivery.create({
            subscriptionId: attempt.subscriptionId,
            event: attempt.event,
            url: attempt.url,
            attempt: attempt.attempt,
            status: attempt.status,
            httpStatus: attempt.httpStatus,
            responseBody: attempt.responseBody,
            errorMessage: attempt.errorMessage,
            requestBody: attempt.requestBody,
            signature: attempt.signature,
            durationMs: attempt.durationMs,
            deliveredAt: attempt.deliveredAt,
          })

          // Roll up subscription health stats.
          const sub = await WebhookSubscription.findById(attempt.subscriptionId) as any
          if (sub) {
            const patch: Record<string, any> = {
              lastDeliveredAt: attempt.deliveredAt,
              lastStatus: attempt.status,
            }
            if (attempt.status === 'success') {
              patch.successCount = (sub.successCount || 0) + 1
            } else if (attempt.status === 'dead_letter' || attempt.status === 'failed') {
              patch.failureCount = (sub.failureCount || 0) + 1
            }
            await WebhookSubscription.update(attempt.subscriptionId, patch)
          }
        } catch (err) {
          logger.error('[webhook] failed to record delivery', err)
        }
      })
    },
  })
}
