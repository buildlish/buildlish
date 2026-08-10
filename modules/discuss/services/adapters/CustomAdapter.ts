import * as crypto from 'crypto'
import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '../AdapterRegistry'
import type { Channel as ChannelRow } from '../../models/Channel.model'
import type { Conversation as ConversationRow } from '../../models/Conversation.model'
import type { Message as MessageRow } from '../../models/Message.model'

/**
 * CustomAdapter — generic webhook adapter for any service that
 * isn't a first-class kind.
 *
 * Wire shape (both inbound and outbound use the same JSON body):
 *
 *   {
 *     conversationId?: string,              // discuss-side id, optional
 *     externalConversationId: string,       // peer id on the remote
 *     externalMessageId: string,
 *     authorExternalId: string,
 *     authorDisplay?: string,
 *     body?: string,
 *     attachments?: Array<{ url, mime, size?, name? }>,
 *     receivedAt?: string,                  // inbound only
 *   }
 *
 * Auth options the workspace configures:
 *
 *   • shared secret — HMAC-SHA256(secret, raw_body) → X-Discuss-Signature
 *   • bearer token  — outbound `Authorization` header
 *
 * Inbound POST → `/api/discuss/webhook/custom_webhook?channel=<code>`
 * verifies signature (when configured), normalises, hands to
 * InboxRouter.
 *
 * Outbound is a single POST to `channel.config.sendUrl` carrying
 * the same JSON shape. Anything the remote returns inside the
 * body's `delivery` key is recorded as the delivery state.
 */
export const CustomAdapter: ChannelAdapter = {
  code: 'custom_webhook',
  displayName: 'Custom webhook',
  kinds: ['custom'],
  capabilities: {
    send_text: true,
    send_media: true,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const cfg: any = (ctx.channel as any).config ?? {}
    const rawBody = (req as any).rawBody ?? JSON.stringify(req?.body ?? {})

    // Optional shared-secret verification.
    if (cfg.secret) {
      const signature = String(req?.headers?.['x-discuss-signature'] ?? '')
      if (!verifySignature(signature, cfg.secret, rawBody)) {
        // eslint-disable-next-line no-console
        console.warn('[CustomAdapter] bad X-Discuss-Signature — dropping')
        return
      }
    }

    const body = req?.body ?? {}
    const inbound = normalize(ctx.channel.code, body)
    if (!inbound) return
    await ctx.onInbound(inbound)
  },

  async send(
    channel: ChannelRow,
    conversation: ConversationRow,
    message: MessageRow,
  ): Promise<NormalizedDelivery> {
    const cfg: any = (channel as any).config ?? {}
    if (!cfg.sendUrl) {
      return {
        externalMessageId: '',
        status: 'failed',
        failureReason: 'Channel config missing `sendUrl`',
      }
    }
    try {
      const payload = {
        conversationId: String(conversation.id),
        externalConversationId: String((conversation as any).externalId ?? ''),
        externalMessageId: String((message as any).id),
        authorExternalId: String((message as any).authorId ?? ''),
        authorDisplay: (message as any).authorDisplay,
        body: (message as any).body,
        attachments: (message as any).attachments,
      }
      const rawBody = JSON.stringify(payload)
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (cfg.authHeader) headers.Authorization = String(cfg.authHeader)
      if (cfg.secret) {
        headers['X-Discuss-Signature'] = `sha256=${crypto.createHmac('sha256', String(cfg.secret)).update(rawBody).digest('hex')}`
      }

      const res = await fetch(String(cfg.sendUrl), { method: 'POST', headers, body: rawBody })
      if (!res.ok) {
        let text = ''
        try { text = await res.text() } catch { /* ignore */ }
        return { externalMessageId: '', status: 'failed', failureReason: `HTTP ${res.status} ${text.slice(0, 200)}` }
      }
      const json: any = await res.json().catch(() => ({}))
      const delivery = json?.delivery ?? {}
      return {
        externalMessageId: String(delivery.externalMessageId || json.id || message.id),
        status: (delivery.status as any) || 'sent',
        sentAt: delivery.sentAt || new Date().toISOString(),
        deliveredAt: delivery.deliveredAt,
        failureReason: delivery.failureReason,
      }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'sendUrl', label: 'Outbound URL', type: 'string', required: true },
        { key: 'secret', label: 'Shared secret', type: 'string', required: false },
        { key: 'authHeader', label: 'Auth header value', type: 'string', required: false },
      ],
    }
  },
}

// ── helpers ────────────────────────────────────────────────────────

function normalize(channelCode: string, body: any): NormalizedInbound | null {
  if (!body?.externalMessageId || !body?.externalConversationId) return null
  return {
    channelCode,
    externalConversationId: String(body.externalConversationId),
    externalMessageId: String(body.externalMessageId),
    authorExternalId: String(body.authorExternalId || ''),
    authorDisplay: body.authorDisplay,
    body: body.body,
    attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
    receivedAt: body.receivedAt || new Date().toISOString(),
    raw: body,
  }
}

function verifySignature(header: string, secret: string, rawBody: string): boolean {
  if (!header) return false
  const expected = header.startsWith('sha256=') ? header.slice(7).toLowerCase() : header.toLowerCase()
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  if (expected.length !== computed.length) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(computed, 'hex'))
  } catch {
    return false
  }
}
