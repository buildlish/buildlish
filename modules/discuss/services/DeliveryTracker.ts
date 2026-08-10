import { Message } from '../models/Message.model'
import type { NormalizedDelivery } from './AdapterRegistry'
import { emitDiscussEvent } from './events'

/**
 * DeliveryTracker — applies provider delivery callbacks to the
 * Message status pipeline.
 *
 * Channels push status updates after an outbound send: "delivered",
 * "read", "failed". Chatwoot threads these into message.status +
 * external_error so agents see real delivery state, not just
 * "sent". Adapters normalise the callback into a NormalizedDelivery
 * and call this via the webhook route's `onDelivery` hook.
 *
 * Matching is by `externalId` — the provider's message id we
 * stored when we sent. Status only moves FORWARD
 * (sending → sent → delivered → read); a late "delivered" after a
 * "read" is ignored so out-of-order callbacks don't regress state.
 */

const RANK: Record<string, number> = {
  drafted: 0, pending_approval: 1, sending: 2,
  sent: 3, delivered: 4, read: 5, failed: 6,
}

export class DeliveryTracker {
  static async apply(update: NormalizedDelivery): Promise<boolean> {
    try {
      if (!update?.externalMessageId) return false
      const rows: any[] = await (Message as any).findAll({
        where: { externalId: update.externalMessageId }, limit: 1,
      } as any).catch(() => [])
      const msg = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!msg) return false

      // Don't regress a more-advanced state, except a failure which
      // always wins (a message can fail after a provisional "sent").
      const current = RANK[msg.status] ?? 0
      const next = RANK[update.status] ?? 0
      if (update.status !== 'failed' && next <= current) return false

      const patch: Record<string, any> = { status: update.status }
      if (update.status === 'delivered') patch.deliveredAt = update.deliveredAt || new Date().toISOString()
      if (update.status === 'read') {
        patch.readAt = new Date().toISOString()
        if (!msg.deliveredAt) patch.deliveredAt = update.deliveredAt || new Date().toISOString()
      }
      if (update.status === 'failed') {
        patch.failedAt = new Date().toISOString()
        patch.failureReason = update.failureReason || 'delivery failed'
      }
      await (Message as any).update(msg.id, patch)

      await emitDiscussEvent('discuss.message.delivery', {
        conversationId: msg.conversationId,
        messageId: msg.id,
        status: update.status,
        externalId: update.externalMessageId,
      })
      return true
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[DeliveryTracker] apply failed:', err)
      return false
    }
  }
}
