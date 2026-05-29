import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * YahyaSendMessageNode — outbound messaging from a workflow.
 *
 * Resolves the channel by `channelCode` (e.g. "slack-prod"), looks up
 * the matching adapter in `AdapterRegistry`, and calls
 * `sendMessage(channel, peerRef, message)`. Writes a `YahyaMessage`
 * row for audit so the same UI that lists inbound messages shows
 * what the workflow sent.
 *
 * Two addressing modes:
 *
 *   - explicit `peerRef`: the platform-specific recipient (Slack
 *     channel id "C12345", WhatsApp phone, etc.)
 *   - by `conversationId`: looks up `YahyaConversation.peerRef` and
 *     uses that — preferred when continuing an existing conversation.
 *
 * Approval gating: because outbound messages are user-visible side
 * effects, callers should pair this with a wait/approval upstream
 * node when triggered by an autonomous policy.
 */
export class YahyaSendMessageNode implements IWorkflowNode {
  type = 'yahya_send_message'
  category = 'action' as const
  name = 'Send Message (Yahya)'
  description = 'Send an outbound message via a Yahya channel adapter (Slack / WhatsApp / Telegram / email).'
  inputs = 1
  outputs = 1

  async execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext,
  ): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const channelCode = parameters.channelCode ? String(parameters.channelCode) : item.channelCode
    const conversationId = parameters.conversationId || item.conversationId
    const explicitPeer = parameters.peerRef || item.peerRef
    const body = String(parameters.body ?? item.body ?? '')

    if (!channelCode && !conversationId) {
      return { items: [{ error: 'yahya_send_message requires `channelCode` or `conversationId`' }] }
    }
    if (!body) return { items: [{ error: 'yahya_send_message requires non-empty `body`' }] }

    try {
      const yahyaModuleId = '@buildlish/module-yahya'
      const yahya: any = await import(/* @vite-ignore */ yahyaModuleId)

      // Resolve channel + peer.
      let channel: any = null
      let peerRef: string | undefined = explicitPeer

      if (conversationId) {
        const convs: any[] = await yahya.YahyaConversation.findAll({ where: { id: conversationId }, limit: 1 } as any)
        const conv = Array.isArray(convs) && convs.length > 0 ? convs[0] : null
        if (!conv) return { items: [{ error: `conversation not found: ${conversationId}` }] }
        peerRef = peerRef || conv.peerRef
        const channels: any[] = await yahya.YahyaChannel.findAll({ where: { id: conv.channelId, isActive: true }, limit: 1 } as any)
        channel = Array.isArray(channels) && channels.length > 0 ? channels[0] : null
      } else {
        const channels: any[] = await yahya.YahyaChannel.findAll({ where: { code: channelCode, isActive: true }, limit: 1 } as any)
        channel = Array.isArray(channels) && channels.length > 0 ? channels[0] : null
      }

      if (!channel) return { items: [{ error: `channel "${channelCode}" not found or inactive` }] }
      if (channel.readOnly) return { items: [{ error: `channel "${channel.code}" is read-only` }] }
      if (!peerRef) return { items: [{ error: 'no peerRef resolved — pass one explicitly or via conversationId' }] }

      const adapter = yahya.AdapterRegistry.get(channel.platform)
      if (!adapter) return { items: [{ error: `no adapter for platform "${channel.platform}"` }] }

      const sendResult = await adapter.sendMessage(channel, peerRef, {
        body,
        inReplyToExternalId: parameters.inReplyToExternalId,
      })

      // Audit: write a YahyaMessage row so the conversation history reflects this outbound.
      let messageId: string | undefined
      try {
        const msg: any = await yahya.YahyaMessage.create({
          conversationId: conversationId || null,
          channelId: channel.id,
          direction: 'out',
          kind: 'text',
          externalId: sendResult?.externalId || null,
          body,
          payload: { source: 'workflow', workflowCode: context.workflowCode, executionId: context.executionId },
        })
        messageId = msg?.id
      } catch { /* audit failure shouldn't fail the send */ }

      return {
        items: [{ status: 'sent', messageId, externalId: sendResult?.externalId, channelCode: channel.code }],
        metadata: { yahyaChannelId: channel.id },
      }
    } catch (err: any) {
      return { items: [{ status: 'skipped', reason: 'yahya module not available', detail: err?.message || String(err) }] }
    }
  }
}
