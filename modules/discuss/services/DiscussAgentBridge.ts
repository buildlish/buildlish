import { eventBus, logger } from '@buildlish/core'
import { Conversation } from '../models/Conversation.model'
import { Channel } from '../models/Channel.model'
import { Message } from '../models/Message.model'

/**
 * DiscussAgentBridge — bridges inbound discuss events to the AI
 * module's agent harness.
 *
 * On `discuss.message.inbound`:
 *   1. Resolve channel.aiAgentCode (or conversation override).
 *   2. If no agent → no-op.
 *   3. Otherwise spin a run with focal context = the conversation,
 *      thread last N messages as conversation history, and tools
 *      = the channel's allowed surface (defaults to `read.*`,
 *      `context.*`, `skill.*`, `memory.*`, `discuss.draft_reply`).
 *   4. The agent's job is NOT to send — it drafts. The composed
 *      message is inserted as an outbound Message with
 *      `status='pending_approval'` (unless channel.requireApproval
 *      is false, in which case OutboxDispatcher sends immediately).
 *
 * Failures are caught and logged. The conversation continues
 * silently — humans can always reply manually.
 */
export class DiscussAgentBridge {
  private static started = false

  static start(): void {
    if (this.started) return
    this.started = true
    try {
      ;(eventBus as any).on?.('discuss.message.inbound', (payload: any) => {
        // Events now flow through eventBus.publish(), which wraps the
        // data as { timestamp, tenantId, data }. Tolerate both the
        // wrapped and the legacy flat shape.
        const data = payload?.data ?? payload
        void this.handleInbound(data).catch((err) => {
          logger.error?.('[DiscussAgentBridge] handleInbound failed', err)
        })
      })
      logger.info?.('[DiscussAgentBridge] subscribed to discuss.message.inbound')
    } catch (err) {
      logger.error?.('[DiscussAgentBridge] start failed', err)
    }
  }

  private static async handleInbound(payload: {
    conversationId: string
    messageId: string
    channelId: string
  }): Promise<void> {
    if (!payload?.conversationId) return

    const conv: any = await (Conversation as any).findById(payload.conversationId).catch(() => null)
    if (!conv) return
    const channel: any = await (Channel as any).findById(conv.channelId).catch(() => null)
    if (!channel) return

    const agentCode = conv.aiAgentCode || channel.aiAgentCode
    if (!agentCode) return  // Humans-only channel.

    // Pull recent thread for context.
    const recent: any[] = await (Message as any).findAll({
      where: { conversationId: conv.id }, limit: 20,
    } as any).catch(() => [])
    const history = recent
      .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
      .map((m) => ({
        role: m.direction === 'in' ? 'user' : 'assistant',
        content: m.body || '',
      }))

    // Hand off to the AI harness. We lazy-import so the discuss
    // module doesn't take a compile-time dep on the harness shape
    // (which may evolve).
    let harness: any = null
    try {
      // @ts-ignore — optional dep at compile time
      const ai = await import('@buildlish/module-ai')
      harness = (ai as any).AgentHarness ?? (ai as any).runAgentForConversation
    } catch {
      logger.warn?.('[DiscussAgentBridge] AI module not available; skipping agent run')
      return
    }
    if (!harness) return

    try {
      const result = await (typeof harness === 'function'
        ? harness({
            agentCode,
            history,
            attachedContext: {
              kind: 'view',
              id: 'discuss_conversations',
              recordId: conv.id,
              label: conv.title,
            },
            mode: 'draft_reply',
          })
        : harness.run?.({
            agentCode,
            history,
            attachedContext: {
              kind: 'view',
              id: 'discuss_conversations',
              recordId: conv.id,
              label: conv.title,
            },
            mode: 'draft_reply',
          }))

      const draftBody = String(result?.body || result?.text || '').trim()
      if (!draftBody) return

      // Insert as outbound pending-approval (or auto-sent if the
      // channel allows it).
      const requireApproval = channel.requireApproval !== false
      await (Message as any).create({
        conversationId: conv.id,
        direction: 'out',
        authorType: 'agent',
        authorId: agentCode,
        authorDisplay: agentCode,
        body: draftBody,
        status: requireApproval ? 'pending_approval' : 'drafted',
        aiRunId: result?.runId,
        skillCode: result?.skillCode,
      })

      // If no approval needed, dispatch immediately.
      if (!requireApproval) {
        try {
          const { OutboxDispatcher } = await import('./OutboxDispatcher.js')
          const created: any[] = await (Message as any).findAll({
            where: { conversationId: conv.id, authorType: 'agent', status: 'drafted' },
            limit: 1,
          } as any).catch(() => [])
          const msg = Array.isArray(created) && created.length > 0 ? created[0] : null
          if (msg) await OutboxDispatcher.send(msg.id, { skipApproval: true })
        } catch { /* tolerate */ }
      }
    } catch (err) {
      logger.error?.('[DiscussAgentBridge] agent run failed', err as any)
    }
  }
}
