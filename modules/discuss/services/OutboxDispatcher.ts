import { Channel } from '../models/Channel.model'
import { Conversation } from '../models/Conversation.model'
import { Message } from '../models/Message.model'
import { AdapterRegistry } from './AdapterRegistry'
import { SendGuardRegistry } from './SendGuardRegistry'
import { emitDiscussEvent } from './events'

/**
 * OutboxDispatcher — sends an outbound message through the right
 * adapter and persists the delivery state the adapter reports.
 *
 * Flow:
 *   1. Resolve message + conversation + channel + adapter
 *   2. If the channel requires approval AND the message is still
 *      drafted, flip to `pending_approval` and bail (UI lets the
 *      human approve / edit / replace)
 *   3. Otherwise mark `sending`, call adapter.send()
 *   4. Persist returned externalId + sentAt + status
 *   5. On failure, mark `failed` with reason; keep the row visible
 *      so the user can retry
 *
 * Idempotent on `(messageId, attempt)` — re-call after a failure
 * resumes from `sending`.
 */
export class OutboxDispatcher {
  static async send(messageId: string, options: { skipApproval?: boolean } = {}): Promise<{ ok: boolean; reason?: string }> {
    try {
      const msg: any = await (Message as any).findById(messageId).catch(() => null)
      if (!msg) return { ok: false, reason: 'message not found' }
      if (msg.direction !== 'out') return { ok: false, reason: 'message is inbound' }
      if (msg.status === 'sent' || msg.status === 'delivered' || msg.status === 'read') {
        return { ok: true, reason: 'already sent' }
      }

      const conv: any = await (Conversation as any).findById(msg.conversationId).catch(() => null)
      if (!conv) return { ok: false, reason: 'conversation not found' }
      const channel: any = await (Channel as any).findById(conv.channelId).catch(() => null)
      if (!channel) return { ok: false, reason: 'channel not found' }

      // Approval gate.
      if (channel.requireApproval && msg.status === 'drafted' && !options.skipApproval) {
        await (Message as any).update(msg.id, { status: 'pending_approval' })
        await emitDiscussEvent('discuss.message.pending_approval', {
          conversationId: conv.id, messageId: msg.id, channelId: channel.id,
        })
        return { ok: true, reason: 'awaiting approval' }
      }

      const adapter = AdapterRegistry.get(channel.adapter)
      if (!adapter) return { ok: false, reason: `adapter "${channel.adapter}" not registered` }

      // Pre-send policy guards (e.g. WhatsApp 24h window → template
      // required). First denial blocks the send and surfaces the
      // reason so the agent can switch to a template.
      const verdict = await SendGuardRegistry.evaluate(channel, conv, msg)
      if (!verdict.allow) {
        await (Message as any).update(msg.id, {
          status: 'failed',
          failedAt: new Date().toISOString(),
          failureReason: verdict.reason || 'blocked by send policy',
          metadata: { ...(msg.metadata || {}), sendGuard: verdict.hint || { blocked: true } },
        })
        return { ok: false, reason: verdict.reason || 'blocked by send policy' }
      }

      await (Message as any).update(msg.id, { status: 'sending' })
      try {
        const delivery = await adapter.send(channel, conv, msg)
        await (Message as any).update(msg.id, {
          externalId: delivery.externalMessageId || msg.externalId,
          status: delivery.status,
          sentAt: delivery.sentAt || new Date().toISOString(),
          deliveredAt: delivery.deliveredAt,
          failureReason: delivery.failureReason,
        })

        // Bump conversation's lastMessageAt + clear unread for our side.
        await (Conversation as any).update(conv.id, {
          lastMessageAt: delivery.sentAt || new Date().toISOString(),
          firstResponseAt: conv.firstResponseAt || new Date().toISOString(),
          stage: conv.stage === 'new' ? 'open' : conv.stage,
        })

        await emitDiscussEvent('discuss.message.outbound', {
          conversationId: conv.id, messageId: msg.id, channelId: channel.id,
          status: delivery.status, externalId: delivery.externalMessageId,
        })
        return { ok: true }
      } catch (err: any) {
        await (Message as any).update(msg.id, {
          status: 'failed',
          failedAt: new Date().toISOString(),
          failureReason: err?.message || String(err),
        })
        return { ok: false, reason: err?.message || String(err) }
      }
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[OutboxDispatcher] dispatch failed:', err)
      return { ok: false, reason: err?.message || String(err) }
    }
  }
}
