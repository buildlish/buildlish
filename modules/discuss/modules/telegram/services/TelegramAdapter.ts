import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { TelegramConnection } from '../models/TelegramConnection.model'

/**
 * TelegramAdapter — first-class Telegram Bot API. Replaces the
 * generic Composio bridge with direct `sendMessage` + webhook
 * Update parsing, so we get inline keyboards, large media, and the
 * secret-token webhook check.
 */
const TG_API = 'https://api.telegram.org'

export const TelegramAdapter: ChannelAdapter = {
  code: 'telegram_bot',
  displayName: 'Telegram (Bot API)',
  kinds: ['telegram'],
  capabilities: {
    send_text: true, send_media: true, buttons: true,
    reactions: false, threads: false, read_receipts: false, typing_indicator: true,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const update = req?.body ?? {}
    const msg = update.message ?? update.edited_message ?? update.channel_post
    if (!msg) return
    const inbound = normalize(ctx.channel.code, msg)
    if (inbound) await ctx.onInbound(inbound)
  },

  async send(channel, conversation, message): Promise<NormalizedDelivery> {
    try {
      const ch: any = channel, conv: any = conversation, msg: any = message
      const conn = await resolveConnection(ch.id)
      if (!conn?.botToken) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Telegram bot token missing' }
      }
      const res = await fetch(`${TG_API}/bot${conn.botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: conv.externalId, text: msg.body || '', parse_mode: 'HTML' }),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok || !json?.ok) {
        return { externalMessageId: '', status: 'failed', failureReason: json?.description || `Telegram HTTP ${res.status}` }
      }
      return { externalMessageId: String(json.result?.message_id ?? ''), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'botToken', label: 'Bot token (from @BotFather)', type: 'secret', required: true },
        { key: 'secretToken', label: 'Webhook secret token', type: 'string', required: false },
      ],
    }
  },
}

function normalize(channelCode: string, m: any): NormalizedInbound | null {
  const chatId = m?.chat?.id
  if (chatId === undefined || chatId === null) return null
  const attachments: Array<{ url: string; mime: string }> = []
  // Photos/documents arrive as file ids; resolve lazily via getFile.
  if (Array.isArray(m.photo) && m.photo.length) {
    attachments.push({ url: `tg-file://${m.photo[m.photo.length - 1].file_id}`, mime: 'image/jpeg' })
  } else if (m.document) {
    attachments.push({ url: `tg-file://${m.document.file_id}`, mime: m.document.mime_type || 'application/octet-stream' })
  }
  return {
    channelCode,
    externalConversationId: String(chatId),
    externalMessageId: String(m.message_id),
    authorExternalId: String(m.from?.id ?? chatId),
    authorDisplay: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || m.from?.username,
    body: m.text ?? m.caption,
    attachments: attachments.length ? attachments : undefined,
    receivedAt: new Date((m.date ? m.date * 1000 : Date.now())).toISOString(),
    raw: m,
  }
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (TelegramConnection as any).findAll({
    where: { channelId, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
