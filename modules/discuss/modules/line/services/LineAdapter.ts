import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { LineConnection } from '../models/LineConnection.model'

/**
 * LineAdapter — LINE Messaging API. Inbound arrives as a batch of
 * events (signature-verified at the route). We reply with the
 * Push API (keyed by the user/group id) rather than the Reply API,
 * because reply tokens expire in ~30s and an agent reply can come
 * much later.
 */
const LINE_API = 'https://api.line.me/v2/bot'

export const LineAdapter: ChannelAdapter = {
  code: 'line',
  displayName: 'LINE',
  kinds: ['line'],
  capabilities: {
    send_text: true, send_media: true, buttons: true,
    reactions: false, threads: false, read_receipts: false, typing_indicator: false,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const events: any[] = Array.isArray(req?.body?.events) ? req.body.events : []
    for (const ev of events) {
      if (ev?.type !== 'message') continue
      const inbound = normalize(ctx.channel.code, ev)
      if (inbound) await ctx.onInbound(inbound)
    }
  },

  async send(channel, conversation, message): Promise<NormalizedDelivery> {
    try {
      const ch: any = channel, conv: any = conversation, msg: any = message
      const conn = await resolveConnection(ch.id)
      if (!conn?.channelAccessToken) {
        return { externalMessageId: '', status: 'failed', failureReason: 'LINE channel access token missing' }
      }
      const res = await fetch(`${LINE_API}/message/push`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${conn.channelAccessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: conv.externalId, messages: [{ type: 'text', text: msg.body || '' }] }),
      })
      if (!res.ok) {
        const json: any = await res.json().catch(() => null)
        return { externalMessageId: '', status: 'failed', failureReason: json?.message || `LINE HTTP ${res.status}` }
      }
      // LINE's push response carries sentMessages[].id when available.
      const json: any = await res.json().catch(() => null)
      return { externalMessageId: String(json?.sentMessages?.[0]?.id ?? ''), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'lineChannelId', label: 'LINE channel ID', type: 'string', required: true },
        { key: 'channelSecret', label: 'Channel secret', type: 'secret', required: true },
        { key: 'channelAccessToken', label: 'Channel access token', type: 'secret', required: true },
      ],
    }
  },
}

function normalize(channelCode: string, ev: any): NormalizedInbound | null {
  const src = ev?.source ?? {}
  const peerId = src.userId || src.groupId || src.roomId
  if (!peerId) return null
  const m = ev.message ?? {}
  const attachments: Array<{ url: string; mime: string }> = []
  if (['image', 'video', 'audio', 'file'].includes(m.type)) {
    attachments.push({ url: `line-content://${m.id}`, mime: mimeFor(m.type) })
  }
  return {
    channelCode,
    externalConversationId: String(peerId),
    externalMessageId: String(m.id ?? ev.webhookEventId ?? `${peerId}:${ev.timestamp ?? ''}`),
    authorExternalId: String(src.userId ?? peerId),
    body: m.type === 'text' ? m.text : (m.type ? `[${m.type}]` : undefined),
    attachments: attachments.length ? attachments : undefined,
    receivedAt: new Date(Number(ev.timestamp) || Date.now()).toISOString(),
    raw: ev,
  }
}

function mimeFor(type: string): string {
  return type === 'image' ? 'image/jpeg' : type === 'video' ? 'video/mp4' : type === 'audio' ? 'audio/m4a' : 'application/octet-stream'
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (LineConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
