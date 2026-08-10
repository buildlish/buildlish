import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { TikTokConnection } from '../models/TikTokConnection.model'

/**
 * TikTokAdapter — TikTok Business Messaging (DMs to a business
 * account). Standalone (not a Meta child) but follows the same
 * ChannelAdapter contract as every other transport: normalise
 * inbound, send outbound, report delivery.
 *
 * TikTok posts conversation events to a single webhook; we
 * normalise the message shape and route through the InboxRouter.
 * Outbound goes to the Business Messaging send endpoint with the
 * OAuth access token. The token is short-lived — `refreshIfNeeded`
 * rotates it using the stored refresh token before each send.
 */
const TIKTOK_API_BASE = 'https://business-api.tiktok.com/open_api/v1.3'

export const TikTokAdapter: ChannelAdapter = {
  code: 'tiktok',
  displayName: 'TikTok Business Messaging',
  kinds: ['tiktok'],
  capabilities: {
    send_text: true,
    send_media: true,
    buttons: false,
    reactions: false,
    threads: false,
    read_receipts: true,
    typing_indicator: false,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const body = req?.body ?? {}
    // TikTok wraps events as { event, data: { ... } } — sometimes a
    // batch under `events: [...]`.
    const events: any[] = Array.isArray(body?.events) ? body.events : [body]
    for (const ev of events) {
      const type = ev?.event ?? ev?.type
      const data = ev?.data ?? ev

      // Delivery / read receipts.
      if (type === 'message_status' || data?.status) {
        if (ctx.onDelivery && data?.message_id) {
          await ctx.onDelivery(mapDelivery(data))
        }
        continue
      }

      const inbound = normalizeInbound(ctx.channel.code, data)
      if (inbound) await ctx.onInbound(inbound)
    }
  },

  async send(channel, conversation, message): Promise<NormalizedDelivery> {
    try {
      const ch: any = channel, conv: any = conversation, msg: any = message
      const conn: any = await resolveConnection(ch.id)
      if (!conn?.accessToken || !conn?.businessId) {
        return { externalMessageId: '', status: 'failed', failureReason: 'TikTok connection missing token or business id' }
      }
      const accessToken = await refreshIfNeeded(conn)

      const res = await fetch(`${TIKTOK_API_BASE}/business/message/send/`, {
        method: 'POST',
        headers: { 'Access-Token': accessToken, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: conn.businessId,
          to_user_id: conv.externalId,
          message: { type: 'text', text: msg.body || '' },
        }),
      })
      const json: any = await res.json().catch(() => null)
      // TikTok returns { code: 0, message: 'OK', data: { message_id } }.
      if (!res.ok || (json && json.code !== 0)) {
        return { externalMessageId: '', status: 'failed', failureReason: json?.message || `TikTok HTTP ${res.status}` }
      }
      return {
        externalMessageId: String(json?.data?.message_id ?? ''),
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
        { key: 'businessId', label: 'TikTok Business ID', type: 'string', required: true },
        { key: 'appId', label: 'App ID', type: 'string', required: true },
        { key: 'appSecret', label: 'App secret', type: 'secret', required: true },
        { key: 'accessToken', label: 'Access token', type: 'secret', required: true },
        { key: 'refreshToken', label: 'Refresh token', type: 'secret', required: false },
        { key: 'webhookSecret', label: 'Webhook secret', type: 'secret', required: false },
      ],
    }
  },
}

// ── helpers ────────────────────────────────────────────────────────

function normalizeInbound(channelCode: string, data: any): NormalizedInbound | null {
  const fromId = String(data?.from_user_id ?? data?.sender_id ?? data?.user_id ?? '')
  if (!fromId) return null
  const attachments: Array<{ url: string; mime: string }> = []
  if (data?.message?.media_url) {
    attachments.push({ url: data.message.media_url, mime: data.message.media_type || 'application/octet-stream' })
  }
  return {
    channelCode,
    externalConversationId: String(data?.conversation_id ?? fromId),
    externalMessageId: String(data?.message_id ?? data?.id ?? `${fromId}:${data?.create_time ?? ''}`),
    authorExternalId: fromId,
    authorDisplay: data?.from_user_name ?? data?.nickname,
    authorAvatarUrl: data?.avatar_url,
    body: data?.message?.text ?? data?.content ?? data?.text,
    attachments: attachments.length ? attachments : undefined,
    receivedAt: new Date(Number(data?.create_time) ? Number(data.create_time) * 1000 : Date.now()).toISOString(),
    raw: data,
  }
}

function mapDelivery(data: any): NormalizedDelivery {
  const s = String(data?.status ?? '').toLowerCase()
  const status: NormalizedDelivery['status'] =
    s === 'read' ? 'read' : s === 'delivered' ? 'delivered' : s === 'failed' ? 'failed' : 'sent'
  return {
    externalMessageId: String(data?.message_id ?? ''),
    status,
    failureReason: status === 'failed' ? (data?.error || data?.reason) : undefined,
  }
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (TikTokConnection as any).findAll({
    where: { channelId, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

/**
 * Refresh the access token if it's expired (or about to). Returns a
 * valid access token. Best-effort — on failure we fall back to the
 * stored token and let the send surface the real error.
 */
async function refreshIfNeeded(conn: any): Promise<string> {
  try {
    const exp = conn.accessTokenExpiresAt ? Date.parse(conn.accessTokenExpiresAt) : 0
    const stillValid = exp && exp - Date.now() > 5 * 60 * 1000
    if (stillValid || !conn.refreshToken || !conn.appId || !conn.appSecret) return conn.accessToken

    const res = await fetch(`${TIKTOK_API_BASE}/oauth2/access_token/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_key: conn.appId,
        client_secret: conn.appSecret,
        grant_type: 'refresh_token',
        refresh_token: conn.refreshToken,
      }),
    })
    const json: any = await res.json().catch(() => null)
    const data = json?.data ?? json
    if (!res.ok || !data?.access_token) return conn.accessToken

    await (TikTokConnection as any).update(conn.id, {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || conn.refreshToken,
      accessTokenExpiresAt: new Date(Date.now() + (Number(data.expires_in) || 86400) * 1000).toISOString(),
    }).catch(() => null)
    return data.access_token
  } catch {
    return conn.accessToken
  }
}
