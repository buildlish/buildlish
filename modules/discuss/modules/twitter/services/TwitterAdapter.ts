import type {
  ChannelAdapter, NormalizedInbound, NormalizedDelivery, WebhookContext,
} from '@buildlish/module-discuss'
import { TwitterConnection } from '../models/TwitterConnection.model'

/**
 * TwitterAdapter — X / Twitter DMs (and optionally @mentions) via
 * the Account Activity API. Inbound arrives as
 * `direct_message_events[]`; we normalise each into a message.
 * Outbound DMs go through the v1.1 DM endpoint (OAuth1-signed).
 *
 * X API access is gated behind a paid tier, so the network calls
 * can't be exercised without one — the shape follows the docs.
 */
export const TwitterAdapter: ChannelAdapter = {
  code: 'twitter',
  displayName: 'X / Twitter',
  kinds: ['twitter'],
  capabilities: {
    send_text: true, send_media: true, buttons: false,
    reactions: false, threads: false, read_receipts: false, typing_indicator: false,
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const body = req?.body ?? {}
    const events: any[] = Array.isArray(body?.direct_message_events) ? body.direct_message_events : []
    const users = body?.users ?? {}
    const selfId = (await resolveConnection(ctx.channel.id))?.profileId
    for (const ev of events) {
      const msg = ev?.message_create
      if (!msg) continue
      const senderId = String(msg.sender_id ?? '')
      // Skip our own outbound echoed back.
      if (selfId && senderId === String(selfId)) continue
      const inbound = normalize(ctx.channel.code, ev, msg, users[senderId])
      if (inbound) await ctx.onInbound(inbound)
    }
  },

  async send(channel: any, conversation: any, message: any): Promise<NormalizedDelivery> {
    try {
      const conn = await resolveConnection(channel.id)
      if (!conn?.accessToken || !conn?.apiKey) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Twitter credentials missing' }
      }
      // v1.1 DM new-event endpoint. OAuth1 signing is delegated to a
      // lazily-imported helper so the dep stays optional.
      const payload = {
        event: {
          type: 'message_create',
          message_create: {
            target: { recipient_id: conversation.externalId },
            message_data: { text: message.body || '' },
          },
        },
      }
      const auth = await oauth1Header(conn, 'POST', 'https://api.twitter.com/1.1/direct_messages/events/new.json')
      if (!auth) return { externalMessageId: '', status: 'failed', failureReason: 'OAuth1 signing unavailable (install oauth-1.0a)' }
      const res = await fetch('https://api.twitter.com/1.1/direct_messages/events/new.json', {
        method: 'POST',
        headers: { Authorization: auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) {
        return { externalMessageId: '', status: 'failed', failureReason: json?.errors?.[0]?.message || `X HTTP ${res.status}` }
      }
      return { externalMessageId: String(json?.event?.id ?? ''), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'profileId', label: 'Profile (user) ID', type: 'string', required: true },
        { key: 'apiKey', label: 'API key', type: 'string', required: true },
        { key: 'apiSecret', label: 'API secret', type: 'secret', required: true },
        { key: 'accessToken', label: 'Access token', type: 'secret', required: true },
        { key: 'accessTokenSecret', label: 'Access token secret', type: 'secret', required: true },
      ],
    }
  },
}

function normalize(channelCode: string, ev: any, msg: any, user: any): NormalizedInbound | null {
  const senderId = String(msg.sender_id ?? '')
  if (!senderId) return null
  return {
    channelCode,
    externalConversationId: senderId,
    externalMessageId: String(ev.id ?? `${senderId}:${ev.created_timestamp ?? ''}`),
    authorExternalId: senderId,
    authorDisplay: user?.name || user?.screen_name,
    authorAvatarUrl: user?.profile_image_url_https,
    body: msg.message_data?.text,
    receivedAt: new Date(Number(ev.created_timestamp) || Date.now()).toISOString(),
    raw: ev,
  }
}

/**
 * Build an OAuth1.0a Authorization header. Uses the optional
 * `oauth-1.0a` package if present; returns null otherwise so the
 * caller can surface an actionable error instead of crashing.
 */
async function oauth1Header(conn: any, method: string, url: string): Promise<string | null> {
  try {
    // @ts-ignore — optional dep
    const OAuthMod = await import('oauth-1.0a').catch(() => null)
    // @ts-ignore — optional dep
    const cryptoMod = await import('crypto').catch(() => null)
    if (!OAuthMod || !cryptoMod) return null
    const OAuth = (OAuthMod as any).default || OAuthMod
    const oauth = new OAuth({
      consumer: { key: conn.apiKey, secret: conn.apiSecret },
      signature_method: 'HMAC-SHA1',
      hash_function(base: string, key: string) {
        return (cryptoMod as any).createHmac('sha1', key).update(base).digest('base64')
      },
    })
    const authData = oauth.toHeader(oauth.authorize({ url, method }, { key: conn.accessToken, secret: conn.accessTokenSecret }))
    return authData.Authorization
  } catch {
    return null
  }
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (TwitterConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
