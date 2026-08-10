import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { TwilioConnection } from '../models/TwilioConnection.model'

/**
 * TwilioAdapter — first-class Twilio SMS (and WhatsApp-via-Twilio).
 * Twilio posts form-encoded webhooks: inbound messages on one URL
 * and message status callbacks on another (both hit our single
 * webhook route; we tell them apart by the presence of
 * `MessageStatus`).
 *
 * Outbound goes to the Messages REST API with HTTP Basic auth
 * (accountSid:authToken).
 */
const TWILIO_BASE = 'https://api.twilio.com/2010-04-01'

export const TwilioAdapter: ChannelAdapter = {
  code: 'twilio',
  displayName: 'Twilio SMS / WhatsApp',
  kinds: ['sms', 'whatsapp'],
  capabilities: {
    send_text: true, send_media: true, buttons: false,
    reactions: false, threads: false, read_receipts: true, typing_indicator: false,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    // Twilio sends application/x-www-form-urlencoded; express urlencoded
    // middleware puts it on req.body.
    const b = req?.body ?? {}

    // Status callback path.
    if (b.MessageStatus || b.SmsStatus) {
      if (ctx.onDelivery && b.MessageSid) {
        await ctx.onDelivery(mapStatus(b))
      }
      return
    }

    // Inbound message.
    const inbound = normalize(ctx.channel.code, b)
    if (inbound) await ctx.onInbound(inbound)
  },

  async send(channel, conversation, message): Promise<NormalizedDelivery> {
    try {
      const ch: any = channel, conv: any = conversation, msg: any = message
      const conn = await resolveConnection(ch.id)
      if (!conn?.accountSid || !conn?.authToken) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Twilio account SID / auth token missing' }
      }
      const isWa = conn.medium === 'whatsapp'
      const params = new URLSearchParams()
      params.set('To', isWa ? ensureWaPrefix(conv.externalId) : conv.externalId)
      if (conn.messagingServiceSid) params.set('MessagingServiceSid', conn.messagingServiceSid)
      else if (conn.fromNumber) params.set('From', isWa ? ensureWaPrefix(conn.fromNumber) : conn.fromNumber)
      params.set('Body', msg.body || '')

      const auth = Buffer.from(`${conn.accountSid}:${conn.authToken}`).toString('base64')
      const res = await fetch(`${TWILIO_BASE}/Accounts/${conn.accountSid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) {
        return { externalMessageId: '', status: 'failed', failureReason: json?.message || `Twilio HTTP ${res.status}` }
      }
      return { externalMessageId: String(json?.sid ?? ''), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'accountSid', label: 'Account SID', type: 'string', required: true },
        { key: 'authToken', label: 'Auth token', type: 'secret', required: true },
        { key: 'fromNumber', label: 'From number', type: 'string', required: false },
        { key: 'messagingServiceSid', label: 'Messaging Service SID', type: 'string', required: false },
        { key: 'medium', label: 'Medium', type: 'enum', enum: ['sms', 'whatsapp'], required: true },
      ],
    }
  },
}

function normalize(channelCode: string, b: any): NormalizedInbound | null {
  const from = b.From
  if (!from) return null
  const attachments: Array<{ url: string; mime: string }> = []
  const numMedia = Number(b.NumMedia || 0)
  for (let i = 0; i < numMedia; i++) {
    const url = b[`MediaUrl${i}`]
    if (url) attachments.push({ url, mime: b[`MediaContentType${i}`] || 'application/octet-stream' })
  }
  return {
    channelCode,
    externalConversationId: String(from).replace(/^whatsapp:/, ''),
    externalMessageId: String(b.MessageSid || b.SmsSid || ''),
    authorExternalId: String(from).replace(/^whatsapp:/, ''),
    authorDisplay: b.ProfileName,
    body: b.Body,
    attachments: attachments.length ? attachments : undefined,
    receivedAt: new Date().toISOString(),
    raw: b,
  }
}

function mapStatus(b: any): NormalizedDelivery {
  const s = String(b.MessageStatus || b.SmsStatus || '').toLowerCase()
  const status: NormalizedDelivery['status'] =
    s === 'delivered' ? 'delivered'
    : s === 'read' ? 'read'
    : (s === 'failed' || s === 'undelivered') ? 'failed'
    : 'sent'
  return {
    externalMessageId: String(b.MessageSid || ''),
    status,
    failureReason: status === 'failed' ? (b.ErrorMessage || `Twilio error ${b.ErrorCode || ''}`.trim()) : undefined,
  }
}

function ensureWaPrefix(n: string): string {
  return n.startsWith('whatsapp:') ? n : `whatsapp:${n}`
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (TwilioConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
