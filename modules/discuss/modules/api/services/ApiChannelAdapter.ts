import type {
  ChannelAdapter, NormalizedDelivery,
} from '@buildlish/module-discuss'
import * as crypto from 'crypto'
import { ApiChannelConnection } from '../models/ApiChannelConnection.model'

/**
 * ApiChannelAdapter — outbound side of the generic API channel.
 * Inbound is ingested via REST routes (see routes/api.ts), not a
 * provider webhook, so `handleWebhook` is unused.
 *
 * Outbound: POST the message to the channel's `outboundWebhookUrl`
 * with an optional HMAC signature so the receiver can verify it
 * came from us.
 */
export const ApiChannelAdapter: ChannelAdapter = {
  code: 'api',
  displayName: 'API channel',
  kinds: ['api'],
  capabilities: {
    send_text: true, send_media: true, buttons: true,
    reactions: true, threads: true, read_receipts: true, typing_indicator: false,
  },

  async handleWebhook(): Promise<void> { /* inbound is via REST ingestion */ },

  async send(channel: any, conversation: any, message: any): Promise<NormalizedDelivery> {
    try {
      const conn = await resolveConnection(channel.id)
      if (!conn?.outboundWebhookUrl) {
        // No callback configured — the consumer is expected to PULL
        // messages via GET; treat as delivered-to-store.
        return { externalMessageId: message.id, status: 'sent', sentAt: new Date().toISOString() }
      }
      const payload = JSON.stringify({
        event: 'message.created',
        channel: channel.code,
        conversationId: conversation.id,
        externalConversationId: conversation.externalId,
        message: {
          id: message.id,
          body: message.body,
          attachments: message.attachments,
          authorType: message.authorType,
        },
      })
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (conn.hmacToken) {
        headers['X-Discuss-Signature'] = 'sha256=' + crypto.createHmac('sha256', conn.hmacToken).update(payload).digest('hex')
      }
      if (conn.outboundAuthHeader) headers['Authorization'] = conn.outboundAuthHeader

      const res = await fetch(conn.outboundWebhookUrl, { method: 'POST', headers, body: payload })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        return { externalMessageId: '', status: 'failed', failureReason: `Callback HTTP ${res.status} ${text.slice(0, 200)}` }
      }
      const json: any = await res.json().catch(() => null)
      return { externalMessageId: String(json?.id ?? message.id), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'identifier', label: 'Channel identifier', type: 'string', required: true },
        { key: 'outboundWebhookUrl', label: 'Outbound callback URL', type: 'string', required: false },
        { key: 'hmacToken', label: 'HMAC secret', type: 'secret', required: false },
        { key: 'hmacMandatory', label: 'Require signed inbound', type: 'boolean', required: false },
      ],
    }
  },
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (ApiChannelConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
