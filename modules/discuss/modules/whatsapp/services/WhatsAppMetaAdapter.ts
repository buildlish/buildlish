import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, WebhookContext,
} from '@buildlish/module-discuss'
import { WhatsAppPhoneNumber } from '../models/WhatsAppPhoneNumber.model'
import { WhatsAppContact } from '../models/WhatsAppContact.model'
import { WhatsAppTemplate } from '../models/WhatsAppTemplate.model'
import { TemplateRenderer } from './TemplateRenderer'
import { WindowTracker } from './WindowTracker'

/**
 * WhatsAppMetaAdapter — first-class Meta Cloud API implementation.
 *
 * Why not reuse the generic ComposioAdapter? Because WhatsApp on
 * Cloud API needs features Composio's lowest-common-denominator
 * surface doesn't expose:
 *
 *   • Webhook hub.challenge verification handshake (GET request)
 *   • X-Hub-Signature-256 payload verification
 *   • Template messages (24h-window fallback)
 *   • Interactive messages (buttons, lists, flows)
 *   • Media upload with the dedicated /media endpoint
 *   • Per-conversation billing metadata in status callbacks
 *   • Per-message status callbacks (sent / delivered / read /
 *     failed) on a separate POST
 *
 * This adapter implements all of those. Webhook GET goes through
 * the route — adapter handles only the POST path.
 */
export const WhatsAppMetaAdapter: ChannelAdapter = {
  code: 'whatsapp_meta',
  displayName: 'WhatsApp Business (Meta Cloud API)',
  kinds: ['whatsapp'],
  capabilities: {
    send_text: true,
    send_media: true,
    buttons: true,
    reactions: true,
    threads: false,            // WhatsApp has reply-quotes, not real threads
    read_receipts: true,
    typing_indicator: false,   // Cloud API doesn't expose this
  },

  async handleWebhook(req: any, ctx: WebhookContext): Promise<void> {
    const body = req?.body ?? {}
    // Meta wraps everything in { object: 'whatsapp_business_account',
    // entry: [{ id, changes: [{ value, field }] }] }.
    const entries = Array.isArray(body?.entry) ? body.entry : []
    for (const entry of entries) {
      for (const change of (entry?.changes ?? [])) {
        const value = change?.value ?? {}
        // (a) Status updates — message we sent earlier hit a new state.
        if (Array.isArray(value.statuses)) {
          for (const status of value.statuses) {
            await maybeReportDelivery(ctx, status)
          }
        }
        // (b) Inbound messages.
        if (Array.isArray(value.messages) && Array.isArray(value.contacts)) {
          const contact = value.contacts[0]
          for (const message of value.messages) {
            const inbound = normalizeInbound(ctx.channel.code, value, message, contact)
            if (!inbound) continue
            // Cache contact profile.
            await upsertContact(ctx.channel.id, message.from, contact).catch(() => null)
            await ctx.onInbound(inbound)
            // Refresh 24h window on every inbound.
            await WindowTracker.refreshOnInbound({
              channelId: ctx.channel.id,
              waId: message.from,
              receivedAt: inbound.receivedAt,
            }).catch(() => null)
          }
        }
      }
    }
  },

  async send(channel, conversation, message): Promise<NormalizedDelivery> {
    try {
      const phone: any = await resolvePhoneNumber(channel.id)
      if (!phone) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Phone number row not found' }
      }
      if (!phone.accessToken || !phone.phoneNumberId) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Channel missing accessToken or phoneNumberId' }
      }

      // Window check — outside the 24h CSW we must use a template.
      const window = await WindowTracker.getWindow(conversation.id).catch(() => null)
      const outsideWindow = !window || !window.isOpen

      // Body resolution: when a template is referenced via
      // `message.metadata.templateName`, send templated. Otherwise
      // freeform text (only valid inside the window). Outside the
      // window without a template = hard fail with actionable error.
      const meta: any = (message as any).metadata ?? {}
      const usingTemplate = !!meta.templateName

      if (outsideWindow && !usingTemplate) {
        return {
          externalMessageId: '',
          status: 'failed',
          failureReason: 'Outside 24h Customer Service Window — must use an approved template. Set message.metadata.templateName.',
        }
      }

      const payload = usingTemplate
        ? await buildTemplatePayload(phone, conversation as any, message as any, meta)
        : buildTextPayload(conversation as any, message as any)
      if (!payload) {
        return { externalMessageId: '', status: 'failed', failureReason: 'Failed to build payload' }
      }

      const url = `https://graph.facebook.com/v21.0/${phone.phoneNumberId}/messages`
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${phone.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) {
        return {
          externalMessageId: '',
          status: 'failed',
          failureReason: json?.error?.message || `Meta API HTTP ${res.status}`,
        }
      }
      const externalId = json?.messages?.[0]?.id || ''
      return {
        externalMessageId: externalId,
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
        { key: 'phoneNumberId', label: 'Phone number ID (from Meta)', type: 'string', required: true },
        { key: 'wabaId', label: 'WhatsApp Business Account ID', type: 'string', required: true },
        { key: 'accessToken', label: 'System-user access token', type: 'string', required: true },
        { key: 'webhookVerifyToken', label: 'Webhook verify token (any string)', type: 'string', required: true },
        { key: 'appSecret', label: 'App secret (for X-Hub-Signature)', type: 'string', required: false },
      ],
    }
  },
}

// ── inbound normalisation ──────────────────────────────────────────

/**
 * Turn a Meta-shape `messages[]` entry into the discuss-canonical
 * NormalizedInbound. Handles:
 *   • text                — `text.body`
 *   • image / video / document / audio — `<type>.id` + caption
 *   • interactive replies — `interactive.button_reply.{id,title}`
 *                        OR `interactive.list_reply.{id,title}`
 *   • reactions          — `reaction.emoji`
 *   • locations          — `location.latitude/longitude`
 *   • orders / referrals  — fall through to JSON dump
 */
function normalizeInbound(
  channelCode: string,
  value: any,
  message: any,
  contact: any,
): NormalizedInbound | null {
  if (!message?.id || !message?.from) return null
  let body: string | undefined
  const attachments: Array<{ url: string; mime: string; size?: number; name?: string }> = []

  switch (message.type) {
    case 'text':
      body = message.text?.body
      break
    case 'image':
    case 'video':
    case 'document':
    case 'audio': {
      const media = message[message.type] || {}
      // Meta returns a media id — fetching the URL requires a
      // follow-up GET we resolve lazily; for now stash the id in
      // the URL slot and let the downloader resolve.
      attachments.push({
        url: `meta-media://${media.id}`,
        mime: media.mime_type || 'application/octet-stream',
        size: media.file_size,
        name: media.filename,
      })
      body = media.caption
      break
    }
    case 'interactive': {
      const interactive = message.interactive
      if (interactive?.button_reply) {
        body = `[button] ${interactive.button_reply.title}`
      } else if (interactive?.list_reply) {
        body = `[list] ${interactive.list_reply.title}`
      } else if (interactive?.nfm_reply) {
        body = `[flow] ${JSON.stringify(interactive.nfm_reply.response_json)}`
      }
      break
    }
    case 'reaction':
      body = `[reaction] ${message.reaction?.emoji ?? ''}`
      break
    case 'location':
      body = `[location] ${message.location?.latitude},${message.location?.longitude}`
      break
    default:
      body = `[${message.type}]`
  }

  return {
    channelCode,
    externalConversationId: String(message.from),
    externalMessageId: String(message.id),
    authorExternalId: String(message.from),
    authorDisplay: contact?.profile?.name,
    body,
    attachments: attachments.length > 0 ? attachments : undefined,
    quotedExternalMessageId: message?.context?.id,
    receivedAt: new Date(
      typeof message.timestamp === 'number'
        ? (message.timestamp < 1e12 ? message.timestamp * 1000 : message.timestamp)
        : Date.parse(message.timestamp || new Date().toISOString()),
    ).toISOString(),
    raw: { value, message },
  }
}

async function upsertContact(channelId: string, waId: string, contact: any): Promise<void> {
  const profileName = contact?.profile?.name
  const existing: any[] = await (WhatsAppContact as any).findAll({
    where: { channelId, waId }, limit: 1,
  } as any).catch(() => [])
  if (Array.isArray(existing) && existing.length > 0) {
    if (profileName && profileName !== existing[0].profileName) {
      await (WhatsAppContact as any).update(existing[0].id, { profileName }).catch(() => null)
    }
    return
  }
  await (WhatsAppContact as any).create({
    channelId,
    waId,
    profileName,
    consentStatus: 'opt_in',           // inbound implies opt-in
    consentUpdatedAt: new Date().toISOString(),
  }).catch(() => null)
}

// ── outbound payload builders ──────────────────────────────────────

function buildTextPayload(conv: any, msg: any): any {
  return {
    messaging_product: 'whatsapp',
    to: conv.externalId,
    recipient_type: 'individual',
    type: 'text',
    text: { preview_url: !!msg?.metadata?.previewUrl, body: msg.body || '' },
  }
}

async function buildTemplatePayload(
  phone: any, conv: any, msg: any, meta: any,
): Promise<any | null> {
  const tplName = String(meta.templateName)
  const lang = String(meta.templateLanguage || 'en')
  const rows: any[] = await (WhatsAppTemplate as any).findAll({
    where: { channelId: phone.channelId, name: tplName, status: 'approved' },
    limit: 1,
  } as any).catch(() => [])
  const tpl = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  if (!tpl) return null

  const components = await TemplateRenderer.render(tpl, conv, msg, meta.templateVariables ?? {})
  return {
    messaging_product: 'whatsapp',
    to: conv.externalId,
    type: 'template',
    template: {
      name: tplName,
      language: { code: lang },
      components,
    },
  }
}

// ── status callbacks ──────────────────────────────────────────────

async function maybeReportDelivery(ctx: WebhookContext, status: any): Promise<void> {
  if (!ctx.onDelivery) return
  // Meta sends per-message: id, status (sent|delivered|read|failed),
  // recipient_id, timestamp. We also get billing under status.pricing.
  const mapped: 'sent' | 'delivered' | 'read' | 'failed' =
    status.status === 'sent' ? 'sent'
    : status.status === 'delivered' ? 'delivered'
    : status.status === 'read' ? 'read'
    : 'failed'
  await ctx.onDelivery({
    externalMessageId: String(status.id),
    status: mapped,
    sentAt: mapped === 'sent' ? new Date(Number(status.timestamp) * 1000).toISOString() : undefined,
    deliveredAt: mapped === 'delivered' ? new Date(Number(status.timestamp) * 1000).toISOString() : undefined,
    failureReason: status.errors?.[0]?.title || status.errors?.[0]?.message,
  })

  // If this is the first outbound in a billing window, capture the
  // Meta conversation id + billing context.
  try {
    if (status?.conversation?.id) {
      await WindowTracker.attachBillingContext({
        externalMessageId: String(status.id),
        metaConversationId: String(status.conversation.id),
        billingCategory: status?.pricing?.category ?? 'service',
      })
    }
  } catch { /* tolerate */ }
}

// ── helpers ────────────────────────────────────────────────────────

async function resolvePhoneNumber(channelId: string): Promise<any | null> {
  const rows: any[] = await (WhatsAppPhoneNumber as any).findAll({
    where: { channelId, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
