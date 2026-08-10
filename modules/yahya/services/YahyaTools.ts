import { MCPServer, Logger } from '@buildlish/core'
import { AdapterRegistry } from './ChannelAdapter'
import { YahyaChannel } from '../models/YahyaChannel.model'
import { YahyaConversation } from '../models/YahyaConversation.model'
import { YahyaMessage } from '../models/YahyaMessage.model'
import { YahyaIdentity } from '../models/YahyaIdentity.model'

const logger = new Logger()

/**
 * YahyaTools — the MCP-tool surface that lets the AgentHarness *act*
 * through Yahya. The router (inbound) hands the harness an identity
 * and the message body; without these tools the harness has nowhere to
 * write the reply, ask for approval, or look up context. The whole
 * Yahya value proposition (messaging-as-UI) depends on this file.
 *
 * Every tool here is approval-flagged because they have user-visible
 * side effects — a stray `yahya_send_message` posts in a real chat. The
 * approval gate sits in MCP / AiToolGrant; admins can grant specific
 * agents the right to bypass for trusted automations.
 *
 * Tool catalog:
 *
 *   yahya_send_message      — post an outbound text to a conversation
 *                             (or directly to a channel + peer)
 *   yahya_post_approval     — render a YES/NO prompt for an upcoming
 *                             destructive action; the user's reply
 *                             unlocks the run in YahyaRouter
 *   yahya_get_conversation  — recent messages + identity context for
 *                             a conversation, so the agent can answer
 *                             with continuity
 *   yahya_list_conversations — search conversations by channel /
 *                             identity / status
 *   yahya_list_channels     — discover configured channels and what
 *                             platforms they speak
 */

interface Resolved {
  channel: any
  conversation?: any
  peerRef?: string
}

/**
 * Resolve a {channelCode | conversationId} pair into the channel +
 * conversation rows the adapter needs. Used by send / post_approval to
 * accept either addressing mode (continuing a conversation vs. starting
 * a fresh one to a peer).
 */
async function resolveTarget(args: Record<string, any>): Promise<
  { ok: true; data: Resolved } | { ok: false; error: string }
> {
  const conversationId = args.conversationId ? String(args.conversationId) : undefined
  const channelCode = args.channelCode ? String(args.channelCode) : undefined
  const explicitPeer = args.peerRef ? String(args.peerRef) : undefined

  if (!conversationId && !channelCode) {
    return { ok: false, error: 'Pass either `conversationId` (continue a thread) or `channelCode` + `peerRef` (start new).' }
  }

  let conversation: any = undefined
  if (conversationId) {
    conversation = await YahyaConversation.findById(conversationId).catch(() => null)
    if (!conversation) return { ok: false, error: `Conversation "${conversationId}" not found` }
  }

  const effectiveChannelId = conversation?.channelId
  const channelRows: any[] = effectiveChannelId
    ? await YahyaChannel.findAll({ where: { id: effectiveChannelId }, limit: 1 } as any).catch(() => [])
    : await YahyaChannel.findAll({ where: { code: channelCode, isActive: true }, limit: 1 } as any).catch(() => [])
  const channel = channelRows[0]
  if (!channel) return { ok: false, error: `Channel "${channelCode || effectiveChannelId}" not found or inactive` }

  const peerRef = explicitPeer || conversation?.peerRef
  if (!peerRef) return { ok: false, error: 'Cannot resolve `peerRef` — pass it explicitly or use an existing conversation' }

  return { ok: true, data: { channel, conversation, peerRef } }
}

/** Stable, random-looking but URL-safe token for approval round-trips. */
function generateApprovalToken(): string {
  const bytes = new Uint8Array(12)
  if (typeof crypto !== 'undefined' && (crypto as any).getRandomValues) {
    ;(crypto as any).getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes).map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 16)
}

export function registerYahyaTools(): void {
  // ── yahya_send_message ──────────────────────────────────────
  MCPServer.registerTool(
    {
      name: 'yahya_send_message',
      module: 'yahya',
      requiresApproval: true,
      description: [
        'Send an outbound text message via a Yahya channel adapter (Slack / WhatsApp / Telegram / email).',
        'Use after the user has asked a question and you have an answer — this is how the agent talks back to the human.',
        'Prefer `conversationId` (continues an existing thread); fall back to `channelCode` + `peerRef` for a fresh contact.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          body:            { type: 'string',  description: 'Message text. Adapters that support blocks render markdown-ish formatting where possible.' },
          conversationId:  { type: 'string',  description: 'Existing YahyaConversation id — preferred when replying.' },
          channelCode:     { type: 'string',  description: 'YahyaChannel code (e.g. "slack-prod") — used when starting a new conversation.' },
          peerRef:         { type: 'string',  description: 'Platform peer id (Slack channel id, WhatsApp phone, etc.). Required when no conversationId.' },
          blocks:          { description: 'Optional adapter-specific structured content (Slack Block Kit, WhatsApp interactive). Adapters flatten when unsupported.' },
        },
        required: ['body'],
      },
    },
    async (args) => {
      const target = await resolveTarget(args)
      if (!target.ok) {
        return { content: [{ type: 'text', text: target.error }], isError: true }
      }
      const { channel, conversation, peerRef } = target.data
      const adapter = AdapterRegistry.get(channel.platform)
      if (!adapter) {
        return { content: [{ type: 'text', text: `No adapter registered for platform "${channel.platform}"` }], isError: true }
      }
      try {
        const sent = await adapter.sendMessage(channel, peerRef!, {
          body: String(args.body),
          blocks: args.blocks,
          inReplyToExternalId: args.inReplyToExternalId ? String(args.inReplyToExternalId) : undefined,
        })

        // Mirror to YahyaMessage so the inbox view shows what the agent
        // said back. Only persist when we have a conversation — channel-
        // only sends (broadcasts) don't get a thread row.
        let messageId: string | undefined
        if (conversation) {
          const row: any = await YahyaMessage.create({
            conversationId: conversation.id,
            channelId: channel.id,
            direction: 'out',
            kind: 'text',
            externalId: sent.externalId,
            body: String(args.body),
            payload: { blocks: args.blocks ?? null },
          } as any).catch(() => null)
          messageId = row?.id
          // Bump conversation last-message timestamp.
          await YahyaConversation.update(conversation.id, { lastMessageAt: new Date() } as any).catch(() => {})
        }

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              ok: true,
              externalId: sent.externalId,
              messageId,
              channel: channel.code,
              peerRef,
            }, null, 2),
          }],
        }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `yahya_send_message failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── yahya_post_approval ─────────────────────────────────────
  MCPServer.registerTool(
    {
      name: 'yahya_post_approval',
      module: 'yahya',
      requiresApproval: true,
      description: [
        'Render a YES / NO approval prompt on the user\'s channel before executing a destructive tool.',
        'Pair with a destructive call: post the prompt, then wait — YahyaRouter will resume your run when the user replies with the approval token.',
        'Use when the user\'s identity is `verified=false` (guest mode), when policy demands explicit consent, or when the action is irreversible.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          conversationId: { type: 'string', description: 'Conversation to post the prompt into. Required.' },
          tool:           { type: 'string', description: 'Name of the destructive tool you intend to call once approved.' },
          args:           { type: 'object', description: 'JSON arguments you plan to pass to that tool — included in the prompt so the user sees what they\'re approving.' },
          rationale:      { type: 'string', description: 'One-line human-readable explanation of the action. Surfaced verbatim in the prompt.' },
        },
        required: ['conversationId', 'tool', 'rationale'],
      },
    },
    async (args) => {
      const target = await resolveTarget(args)
      if (!target.ok) {
        return { content: [{ type: 'text', text: target.error }], isError: true }
      }
      const { channel, conversation, peerRef } = target.data
      const adapter = AdapterRegistry.get(channel.platform)
      if (!adapter || !conversation) {
        return { content: [{ type: 'text', text: `No adapter for "${channel.platform}" or conversation missing` }], isError: true }
      }
      try {
        const approvalToken = generateApprovalToken()
        const sent = await adapter.postApprovalPrompt(channel, peerRef!, {
          tool: String(args.tool),
          args: (args.args as Record<string, any>) || {},
          approvalToken,
          rationale: String(args.rationale),
        })

        // Persist the awaiting-approval message so the inbound router
        // can resume the right run when the user replies. The router
        // matches on (approvalToken in payload, awaitingApproval=true).
        const row: any = await YahyaMessage.create({
          conversationId: conversation.id,
          channelId: channel.id,
          direction: 'out',
          kind: 'approval',
          externalId: sent.externalId,
          body: `Approval requested: ${args.tool}`,
          awaitingApproval: true,
          payload: {
            tool: args.tool,
            args: args.args ?? {},
            rationale: args.rationale,
            approvalToken,
          },
        } as any).catch(() => null)

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              ok: true,
              messageId: row?.id,
              approvalToken,
              externalId: sent.externalId,
              hint: `Wait for an inbound message containing approvalToken=${approvalToken}. YahyaRouter will resume this run automatically.`,
            }, null, 2),
          }],
        }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `yahya_post_approval failed: ${e?.message || e}` }], isError: true }
      }
    },
  )

  // ── yahya_get_conversation ──────────────────────────────────
  MCPServer.registerTool(
    {
      name: 'yahya_get_conversation',
      module: 'yahya',
      description: [
        'Fetch a conversation\'s recent message history and identity context.',
        'Use at the start of a turn so the agent can answer with continuity — who you\'re talking to, what was said last, and which channel they reached you on.',
      ].join(' '),
      inputSchema: {
        type: 'object',
        properties: {
          conversationId: { type: 'string', description: 'YahyaConversation id.' },
          limit:          { type: 'integer', default: 20, description: 'How many recent messages to return. Max 100.' },
        },
        required: ['conversationId'],
      },
    },
    async (args) => {
      const conversation: any = await YahyaConversation.findById(String(args.conversationId)).catch(() => null)
      if (!conversation) {
        return { content: [{ type: 'text', text: `Conversation "${args.conversationId}" not found` }], isError: true }
      }
      const limit = Math.min(Math.max(1, Number(args.limit ?? 20)), 100)
      const messages: any[] = await YahyaMessage.findAll({
        where: { conversationId: conversation.id },
        // Most recent first; the agent can reverse for chronological display.
        orderBy: ['-createdAt'],
        limit,
      } as any).catch(() => [])

      let identity: any = null
      if (conversation.identityId) {
        identity = await YahyaIdentity.findById(conversation.identityId).catch(() => null)
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            conversation: {
              id: conversation.id,
              title: conversation.title,
              channelId: conversation.channelId,
              peerRef: conversation.peerRef,
              agentCode: conversation.agentCode,
              status: conversation.status,
              lastMessageAt: conversation.lastMessageAt,
            },
            identity: identity ? {
              id: identity.id, userId: identity.userId,
              externalId: identity.externalId, verified: !!identity.verifiedAt,
              persona: identity.personaCode,
            } : null,
            messages: messages.map(m => ({
              id: m.id,
              direction: m.direction,
              kind: m.kind,
              body: m.body,
              awaitingApproval: !!m.awaitingApproval,
              runId: m.runId,
              createdAt: m.createdAt,
            })),
          }, null, 2),
        }],
      }
    },
  )

  // ── yahya_list_conversations ────────────────────────────────
  MCPServer.registerTool(
    {
      name: 'yahya_list_conversations',
      module: 'yahya',
      description: 'Find conversations by channel, status, identity, or recency. Use to triage an inbox or find a thread the user mentioned.',
      inputSchema: {
        type: 'object',
        properties: {
          channelCode: { type: 'string',  description: 'Filter to one channel by code.' },
          status:      { type: 'string',  enum: ['active', 'archived', 'closed'], description: 'Conversation status.' },
          identityId:  { type: 'string',  description: 'Filter to a specific user identity.' },
          limit:       { type: 'integer', default: 20, description: 'Max conversations to return. Capped at 100.' },
        },
      },
    },
    async (args) => {
      const limit = Math.min(Math.max(1, Number(args.limit ?? 20)), 100)
      const where: any = {}

      if (args.channelCode) {
        const ch: any[] = await YahyaChannel.findAll({ where: { code: String(args.channelCode) }, limit: 1 } as any).catch(() => [])
        if (ch[0]) where.channelId = ch[0].id
        else return { content: [{ type: 'text', text: `Channel "${args.channelCode}" not found` }], isError: true }
      }
      if (args.status) where.status = String(args.status)
      if (args.identityId) where.identityId = String(args.identityId)

      const rows: any[] = await YahyaConversation.findAll({
        where,
        orderBy: ['-lastMessageAt'],
        limit,
      } as any).catch(() => [])

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: rows.length,
            conversations: rows.map(c => ({
              id: c.id, title: c.title, channelId: c.channelId,
              peerRef: c.peerRef, status: c.status,
              identityId: c.identityId, lastMessageAt: c.lastMessageAt,
            })),
          }, null, 2),
        }],
      }
    },
  )

  // ── yahya_list_channels ─────────────────────────────────────
  MCPServer.registerTool(
    {
      name: 'yahya_list_channels',
      module: 'yahya',
      description: 'Discover configured Yahya channels (platforms + codes). Use before yahya_send_message when you don\'t already have a conversationId.',
      inputSchema: {
        type: 'object',
        properties: {
          platform: { type: 'string', description: 'Optional filter by platform (slack / whatsapp / telegram / email).' },
        },
      },
    },
    async (args) => {
      const where: any = { isActive: true }
      if (args.platform) where.platform = String(args.platform)

      const rows: any[] = await YahyaChannel.findAll({ where, orderBy: ['code'], limit: 100 } as any).catch(() => [])

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: rows.length,
            // Only public fields — no secrets / tokens. The full row
            // requires the right ACL on the YahyaChannel model itself.
            channels: rows.map(c => ({
              code: c.code, platform: c.platform, name: c.name,
              defaultAgentCode: c.defaultAgentCode, readOnly: c.readOnly,
            })),
          }, null, 2),
        }],
      }
    },
  )

  logger.info('🌸 Yahya MCP tools registered: send_message, post_approval, get_conversation, list_conversations, list_channels')
}
