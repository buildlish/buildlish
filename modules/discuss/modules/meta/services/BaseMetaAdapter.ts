import type {
  ChannelAdapter, ChannelCapabilities, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { MetaConnection } from '../models/MetaConnection.model'
import { MetaGraphClient } from './MetaGraphClient'

/**
 * BaseMetaAdapter — the shared implementation every Meta child
 * adapter inherits.
 *
 * Messenger and Instagram speak the SAME Send API + webhook shape
 * (`entry[].messaging[]`, send via `/me/messages`). They differ
 * only in the webhook's top-level `object` and a couple of labels.
 * So the base owns the whole flow — normalise inbound, resolve the
 * Page token, send outbound, report delivery — and a child is just:
 *
 *   export const MessengerAdapter = new (class extends BaseMetaAdapter {
 *     code = 'messenger_graph'; platform = 'messenger'; kinds = ['messenger']
 *   })()
 *
 * Facebook Page feed/comments use a different shape (`changes[]`),
 * so FacebookAdapter overrides `handleWebhook` + `send` while still
 * reusing the credential resolution + Graph client from the base.
 *
 * That's the "inherit from meta" contract the workspace asked for:
 * one base, thin children, each its own submodule.
 */
export abstract class BaseMetaAdapter implements ChannelAdapter {
  abstract code: string
  abstract displayName: string
  abstract platform: 'messenger' | 'instagram' | 'facebook'
  abstract kinds: string[]

  capabilities: ChannelCapabilities = {
    send_text: true,
    send_media: true,
    buttons: true,
    reactions: true,
    threads: false,
    read_receipts: true,
    typing_indicator: true,
  }

  /** Messaging type for the Send API. RESPONSE is correct for
   *  replying within the standard messaging window. */
  protected messagingType = 'RESPONSE'

  // ── inbound ──────────────────────────────────────────────────

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const body = req?.body ?? {}
    const entries = Array.isArray(body?.entry) ? body.entry : []
    const conn = await this.resolveConnection(ctx.channel.id)

    for (const entry of entries) {
      const events = Array.isArray(entry?.messaging) ? entry.messaging
        : Array.isArray(entry?.standby) ? entry.standby
        : []
      for (const ev of events) {
        // (a) delivery / read receipts for messages WE sent.
        if (ev?.delivery || ev?.read) {
          await this.reportReceipt(ctx, ev)
          continue
        }
        // (b) inbound message or postback from the user.
        const inbound = await this.normalize(ctx.channel.code, ev, conn)
        if (inbound) await ctx.onInbound(inbound)
      }
    }
  }

  protected async normalize(
    channelCode: string,
    ev: any,
    conn: any,
  ): Promise<NormalizedInbound | null> {
    const senderId = String(ev?.sender?.id ?? '')
    if (!senderId) return null
    // Skip echoes of our own outbound.
    if (ev?.message?.is_echo) return null

    let body: string | undefined
    const attachments: Array<{ url: string; mime: string; name?: string }> = []

    if (ev?.message?.text) {
      body = ev.message.text
    } else if (Array.isArray(ev?.message?.attachments)) {
      for (const att of ev.message.attachments) {
        const url = att?.payload?.url
        if (url) attachments.push({ url, mime: mimeForType(att.type), name: att.type })
      }
      body = attachments.length ? undefined : `[${ev.message.attachments[0]?.type ?? 'attachment'}]`
    } else if (ev?.postback) {
      body = `[postback] ${ev.postback.title ?? ev.postback.payload ?? ''}`
    } else if (ev?.reaction) {
      body = `[reaction] ${ev.reaction.emoji ?? ''}`
    } else {
      return null
    }

    // Resolve a display name once, lazily (Graph profile lookup).
    let display: string | undefined
    let avatarUrl: string | undefined
    if (conn?.pageAccessToken) {
      const profile = await MetaGraphClient.getUserProfile(conn.pageAccessToken, senderId).catch(() => null)
      display = profile?.name
      avatarUrl = profile?.avatarUrl
    }

    return {
      channelCode,
      externalConversationId: senderId,        // 1 thread per user per page
      externalMessageId: String(ev?.message?.mid ?? ev?.postback?.mid ?? `${senderId}:${ev?.timestamp ?? ''}`),
      authorExternalId: senderId,
      authorDisplay: display,
      authorAvatarUrl: avatarUrl,
      body,
      attachments: attachments.length ? attachments : undefined,
      receivedAt: new Date(Number(ev?.timestamp) || Date.now()).toISOString(),
      raw: ev,
    }
  }

  protected async reportReceipt(ctx: WebhookContext, ev: any): Promise<void> {
    if (!ctx.onDelivery) return
    if (ev.read) {
      // Messenger 'read' has a watermark, not per-message ids — best
      // effort: mark the most recent sent message read is handled by
      // the tracker via watermark. We surface a coarse signal.
      return
    }
    const mids: string[] = Array.isArray(ev?.delivery?.mids) ? ev.delivery.mids : []
    for (const mid of mids) {
      const update: NormalizedDelivery = {
        externalMessageId: String(mid),
        status: 'delivered',
        deliveredAt: new Date(Number(ev?.delivery?.watermark) || Date.now()).toISOString(),
      }
      await ctx.onDelivery(update)
    }
  }

  // ── outbound ─────────────────────────────────────────────────

  async send(channel: any, conversation: any, message: any): Promise<NormalizedDelivery> {
    const conn = await this.resolveConnection(channel.id)
    if (!conn?.pageAccessToken) {
      return { externalMessageId: '', status: 'failed', failureReason: 'Meta connection missing page access token' }
    }
    const payload = this.buildOutbound(message)
    const result = await MetaGraphClient.sendMessage(
      conn.pageAccessToken,
      conversation.externalId,
      payload,
      { messagingType: this.messagingType },
    )
    if (!result.ok) {
      return { externalMessageId: '', status: 'failed', failureReason: result.error }
    }
    return { externalMessageId: result.externalMessageId || '', status: 'sent', sentAt: new Date().toISOString() }
  }

  /** Build the Send API `message` object. Override for buttons /
   *  quick replies / media-specific shapes. */
  protected buildOutbound(message: any): Record<string, any> {
    const att = Array.isArray(message?.attachments) ? message.attachments[0] : null
    if (att?.url) {
      return {
        attachment: {
          type: att.mime?.startsWith('image/') ? 'image' : att.mime?.startsWith('video/') ? 'video' : 'file',
          payload: { url: att.url, is_reusable: true },
        },
      }
    }
    return { text: message?.body || '' }
  }

  // ── shared helpers ───────────────────────────────────────────

  protected async resolveConnection(channelId: string): Promise<any | null> {
    const rows: any[] = await (MetaConnection as any).findAll({
      where: { channelId, isActive: true }, limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  setupSchema() {
    return {
      fields: [
        { key: 'pageId', label: 'Facebook Page ID', type: 'string', required: true },
        { key: 'pageAccessToken', label: 'Page access token', type: 'secret', required: true },
        { key: 'appSecret', label: 'App secret (X-Hub-Signature)', type: 'secret', required: false },
        { key: 'webhookVerifyToken', label: 'Webhook verify token', type: 'string', required: true },
      ],
    }
  }
}

function mimeForType(type?: string): string {
  switch (type) {
    case 'image': return 'image/jpeg'
    case 'video': return 'video/mp4'
    case 'audio': return 'audio/mpeg'
    case 'file':  return 'application/octet-stream'
    default:      return 'application/octet-stream'
  }
}
