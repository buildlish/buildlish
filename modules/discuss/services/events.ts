import { eventBus, TenantContext } from '@buildlish/core'

/**
 * emitDiscussEvent — the single seam for Discuss domain events.
 *
 * Why this exists: the core webhook engine (initWebhooks, started
 * by the webhook module) subscribes to the eventBus `*` channel,
 * which `eventBus.publish()` re-emits on — but ONLY publish() does,
 * and only events carrying a `tenantId` get fanned out to
 * WebhookSubscription rows. The old code used `eventBus.emit()`
 * directly, which fires in-process listeners but never reaches the
 * `*` channel — so nothing external could subscribe.
 *
 * Routing through publish() with the current tenant gives us, for
 * free, Chatwoot's WebhookListener behaviour: any external system
 * can subscribe to `discuss.message.inbound` / `.outbound` /
 * `.conversation.created` and receive an HMAC-signed POST.
 *
 * In-process consumers (DiscussAgentBridge) keep working because
 * publish() still emits the named event — they just read the
 * payload off `.data` (see DiscussAgentBridge).
 *
 * Event names are stable and form the public webhook vocabulary:
 *   discuss.message.inbound
 *   discuss.message.outbound
 *   discuss.message.pending_approval
 *   discuss.message.delivery
 *   discuss.conversation.created
 */
export async function emitDiscussEvent(event: string, data: Record<string, any>): Promise<void> {
  let tenantId: string | undefined
  let userId: string | undefined
  try {
    const tenant = TenantContext.getCurrentTenant()
    tenantId = tenant?.tenantId
    userId = tenant?.userId
  } catch {
    /* no tenant context (e.g. a poll loop) — publish anyway for
       in-process listeners; webhook fan-out simply won't match. */
  }
  try {
    await eventBus.publish(event, data, { tenantId, userId })
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[discuss] emit "${event}" failed:`, err)
  }
}
