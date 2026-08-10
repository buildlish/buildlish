import type { ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext } from '../AdapterRegistry'
import type { Channel as ChannelRow } from '../../models/Channel.model'
import type { Conversation as ConversationRow } from '../../models/Conversation.model'
import type { Message as MessageRow } from '../../models/Message.model'

/**
 * ComposioAdapter — generic bridge to Composio-backed channels
 * (WhatsApp, Slack, Telegram, Instagram, Email, SMS).
 *
 * Composio exposes per-platform actions through a single API.
 * Rather than ship five separate adapter files we ship ONE that
 * fans out to the right Composio action based on `channel.kind`.
 *
 * Webhook contract:
 *   • Composio posts to `/api/discuss/webhook/composio?kind=<kind>`
 *   • The route hands the body to this adapter via `handleWebhook`
 *   • This adapter normalises by kind (whatsapp shape != slack shape)
 *     and calls `ctx.onInbound`
 *
 * Send contract:
 *   • Look up the channel's `config.composioConnectionId`
 *   • Call composio.actions.execute(actionForKind(kind), { ... })
 *   • Return delivery state
 *
 * The actual Composio SDK call is lazily imported so workspaces
 * that don't install composio still load this module.
 */
export const ComposioAdapter: ChannelAdapter = {
  code: 'composio',
  displayName: 'Composio (WhatsApp / Slack / Telegram / Insta / Email / SMS)',
  kinds: ['whatsapp', 'slack', 'telegram', 'instagram', 'messenger', 'email', 'sms'],
  capabilities: {
    send_text: true,
    send_media: true,
    buttons: true,
    reactions: true,
    threads: true,
    read_receipts: true,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const kind = String(req?.query?.kind ?? ctx.channel.kind)
    const body = req?.body ?? {}
    const inbound = normalizeByKind(kind, ctx.channel.code, body)
    if (inbound) await ctx.onInbound(inbound)
  },

  async send(
    channel: ChannelRow,
    conversation: ConversationRow,
    message: MessageRow,
  ): Promise<NormalizedDelivery> {
    try {
      // @ts-ignore — optional dep
      const composio = await import('@buildlish/module-composio').catch(() => null)
      if (!composio) {
        return {
          externalMessageId: '',
          status: 'failed',
          failureReason: 'Composio module not installed',
        }
      }
      const cfg: any = (channel as any).config ?? {}
      const action = composioActionForKind(channel.kind as string)
      if (!action) {
        return { externalMessageId: '', status: 'failed', failureReason: `No composio action for kind ${channel.kind}` }
      }
      const result = await (composio as any).ComposioClient?.execute({
        action,
        connectionId: cfg.composioConnectionId,
        params: buildSendParams(channel.kind as string, conversation as any, message as any),
      })
      return {
        externalMessageId: result?.id || result?.message_id || '',
        status: 'sent',
        sentAt: new Date().toISOString(),
      }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'kind', label: 'Channel type', type: 'enum', required: true },
        { key: 'composioConnectionId', label: 'Composio connection id', type: 'string', required: true },
        { key: 'identifier', label: 'Phone / handle / address', type: 'string', required: true },
      ],
    }
  },
}

// ── normalisation per kind ─────────────────────────────────────────

function normalizeByKind(kind: string, channelCode: string, body: any): NormalizedInbound | null {
  // Each branch is intentionally permissive — Composio normalises
  // a lot already, but the exact field names vary by platform.
  switch (kind) {
    case 'whatsapp': {
      const m = body?.message ?? body
      return {
        channelCode,
        externalConversationId: String(m?.from || m?.chat_id || ''),
        externalMessageId: String(m?.id || m?.message_id || ''),
        authorExternalId: String(m?.from || ''),
        authorDisplay: m?.from_name,
        body: m?.text?.body ?? m?.body ?? m?.text,
        receivedAt: new Date((m?.timestamp ?? Date.now()) * (typeof m?.timestamp === 'number' && m.timestamp < 1e12 ? 1000 : 1)).toISOString(),
        raw: body,
      }
    }
    case 'slack': {
      return {
        channelCode,
        externalConversationId: String(body?.channel || body?.thread_ts || ''),
        externalMessageId: String(body?.ts || body?.event_ts || ''),
        authorExternalId: String(body?.user || ''),
        authorDisplay: body?.user_profile?.display_name,
        body: body?.text,
        receivedAt: new Date().toISOString(),
        raw: body,
      }
    }
    case 'telegram': {
      const m = body?.message ?? body
      return {
        channelCode,
        externalConversationId: String(m?.chat?.id || ''),
        externalMessageId: String(m?.message_id || ''),
        authorExternalId: String(m?.from?.id || ''),
        authorDisplay: m?.from?.first_name,
        body: m?.text,
        receivedAt: new Date((m?.date ?? Math.floor(Date.now() / 1000)) * 1000).toISOString(),
        raw: body,
      }
    }
    case 'instagram':
    case 'messenger': {
      const entry = Array.isArray(body?.entry) ? body.entry[0] : body
      const m = entry?.messaging?.[0] ?? entry
      return {
        channelCode,
        externalConversationId: String(m?.sender?.id || ''),
        externalMessageId: String(m?.message?.mid || ''),
        authorExternalId: String(m?.sender?.id || ''),
        body: m?.message?.text,
        receivedAt: new Date(m?.timestamp || Date.now()).toISOString(),
        raw: body,
      }
    }
    case 'email': {
      return {
        channelCode,
        externalConversationId: String(body?.threadId || body?.references || body?.from || ''),
        externalMessageId: String(body?.messageId || body?.id || ''),
        authorExternalId: String(body?.from?.address || body?.from || ''),
        authorDisplay: body?.from?.name,
        body: body?.text,
        bodyHtml: body?.html,
        receivedAt: new Date(body?.date || Date.now()).toISOString(),
        raw: body,
      }
    }
    case 'sms': {
      return {
        channelCode,
        externalConversationId: String(body?.from || ''),
        externalMessageId: String(body?.MessageSid || body?.id || ''),
        authorExternalId: String(body?.from || body?.From || ''),
        body: body?.body ?? body?.Body,
        receivedAt: new Date().toISOString(),
        raw: body,
      }
    }
    default:
      return null
  }
}

// ── Composio action mapping ────────────────────────────────────────

function composioActionForKind(kind: string): string | null {
  switch (kind) {
    case 'whatsapp':  return 'WHATSAPP_SEND_MESSAGE'
    case 'slack':     return 'SLACK_SEND_MESSAGE'
    case 'telegram':  return 'TELEGRAM_SEND_MESSAGE'
    case 'instagram': return 'INSTAGRAM_SEND_MESSAGE'
    case 'messenger': return 'MESSENGER_SEND_MESSAGE'
    case 'email':     return 'EMAIL_SEND'
    case 'sms':       return 'SMS_SEND'
    default: return null
  }
}

function buildSendParams(kind: string, conv: any, msg: any): any {
  switch (kind) {
    case 'whatsapp':
    case 'sms':
      return { to: conv.externalId, body: msg.body }
    case 'slack':
      return { channel: conv.externalId, text: msg.body, thread_ts: conv.externalId.includes('.') ? conv.externalId : undefined }
    case 'telegram':
      return { chat_id: conv.externalId, text: msg.body }
    case 'instagram':
    case 'messenger':
      return { recipient_id: conv.externalId, message: { text: msg.body } }
    case 'email':
      return { to: conv.externalId, subject: conv.title, body: msg.body, html: msg.bodyHtml }
    default:
      return { body: msg.body }
  }
}
