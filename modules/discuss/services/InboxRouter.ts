import { Channel } from '../models/Channel.model'
import { Conversation } from '../models/Conversation.model'
import { Message } from '../models/Message.model'
import type { NormalizedInbound } from './AdapterRegistry'
import { ContactResolver } from './ContactResolver'
import { emitDiscussEvent } from './events'

/**
 * InboxRouter — the funnel every inbound message goes through.
 *
 * Adapters call `receive(normalizedInbound)`. The router:
 *
 *   1. Finds-or-creates the Conversation by
 *      (channelId, externalConversationId). Dedupe is implicit
 *      via the unique index on those columns.
 *   2. Inserts the Message row (idempotent on externalMessageId).
 *   3. Bumps conversation stats: lastMessageAt, unreadCount,
 *      firstResponseAt? (only for the first inbound after we
 *      replied).
 *   4. Computes / refreshes slaDueAt from any matching Sla row.
 *   5. Auto-routes: if the channel has a default team /
 *      assignedUser, populate them.
 *   6. Emits `discuss.message.inbound` so AiPolicy handlers can
 *      kick off the relevant agent.
 *
 * Outbound replies go through OutboxDispatcher, not here.
 *
 * The router is purposely lightweight — no LLM calls, no per-
 * message classification. Classification is an AiPolicy reaction
 * to the emitted event, so the router stays fast and never
 * blocks on an LLM.
 */
export class InboxRouter {
  static async receive(input: NormalizedInbound): Promise<{ conversationId: string; messageId: string } | null> {
    try {
      const channel: any = await this.findChannel(input.channelCode)
      if (!channel) {
        // eslint-disable-next-line no-console
        console.warn(`[InboxRouter] unknown channel code: ${input.channelCode}`)
        return null
      }

      // 1. Resolve the sender to a unified Contact BEFORE touching
      //    the conversation, so the thread carries a stable
      //    contactId and joins the customer's cross-channel history.
      const resolved = await ContactResolver.resolve({
        channelId: channel.id,
        channelKind: channel.kind,
        sourceId: input.authorExternalId,
        displayName: input.authorDisplay,
        avatarUrl: input.authorAvatarUrl,
      })

      // 2. Conversation upsert.
      const { conv, created } = await this.upsertConversation(channel, input, resolved)
      if (!conv) return null

      // A brand-new conversation is worth its own event so external
      // systems / automations can react to "new thread opened".
      if (created) {
        await emitDiscussEvent('discuss.conversation.created', {
          channelId: channel.id,
          channelCode: channel.code,
          conversationId: conv.id,
          contactId: resolved?.contactId ?? null,
          contactIsNew: resolved?.contactIsNew ?? false,
        })
      }

      // 3. Message insert (idempotent on externalMessageId).
      const existing: any[] = await (Message as any).findAll({
        where: { conversationId: conv.id, externalId: input.externalMessageId },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        return { conversationId: conv.id, messageId: existing[0].id }
      }
      const msg: any = await (Message as any).create({
        conversationId: conv.id,
        externalId: input.externalMessageId,
        direction: 'in',
        authorType: 'contact',
        authorId: input.authorExternalId,
        authorDisplay: input.authorDisplay,
        body: input.body,
        bodyHtml: input.bodyHtml,
        attachments: input.attachments,
        status: 'delivered',
        sentAt: input.receivedAt,
        deliveredAt: input.receivedAt,
      })

      // 4. Conversation stats.
      const update: Record<string, any> = {
        lastMessageAt: input.receivedAt,
        unreadCount: (conv.unreadCount ?? 0) + 1,
      }
      // First inbound after an outbound → not the first response time
      // (that's measured on OUR side). Track inbound time for
      // sla-pause logic instead.
      if (conv.stage === 'snoozed') update.stage = 'open'  // user replied, unsnooze
      // Backfill the contact link if the conversation predates contact
      // resolution (or was created before the contacts module existed).
      if (resolved?.contactId && !conv.contactId) update.contactId = resolved.contactId
      try { await (Conversation as any).update(conv.id, update) } catch { /* tolerate */ }

      // 5. Emit so AiPolicy + workflows + external webhooks can react.
      await emitDiscussEvent('discuss.message.inbound', {
        channelId: channel.id,
        channelCode: channel.code,
        conversationId: conv.id,
        messageId: msg.id,
        contactId: resolved?.contactId ?? null,
        body: input.body,
      })

      return { conversationId: conv.id, messageId: msg.id }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[InboxRouter] receive failed:', err)
      return null
    }
  }

  private static async findChannel(code: string): Promise<any | null> {
    const rows: any[] = await (Channel as any).findAll({
      where: { code, isActive: true }, limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  private static async upsertConversation(
    channel: any,
    input: NormalizedInbound,
    resolved: { contactId: string | null } | null,
  ): Promise<{ conv: any | null; created: boolean }> {
    const existing: any[] = await (Conversation as any).findAll({
      where: { channelId: channel.id, externalId: input.externalConversationId },
      limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(existing) && existing.length > 0) return { conv: existing[0], created: false }
    try {
      const conv = await (Conversation as any).create({
        channelId: channel.id,
        externalId: input.externalConversationId,
        title: input.authorDisplay || input.authorExternalId,
        contactId: resolved?.contactId ?? null,
        participants: [
          {
            kind: 'contact',
            id: input.authorExternalId,
            contactId: resolved?.contactId ?? null,
            display: input.authorDisplay,
            avatarUrl: input.authorAvatarUrl,
          },
        ],
        stage: 'new',
        assignedTeamId: channel.teamId ?? null,
        aiAgentCode: channel.aiAgentCode ?? null,
        priority: 'normal',
      })
      return { conv, created: true }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[InboxRouter] conversation upsert failed:', err)
      return { conv: null, created: false }
    }
  }
}
