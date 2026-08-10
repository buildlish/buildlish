import type { ChannelAdapter, NormalizedDelivery } from '@buildlish/module-discuss'
import { eventBus } from '@buildlish/core'

/**
 * WebWidgetAdapter — outbound side of the website chat widget.
 *
 * Inbound is ingested via the widget REST routes (visitor → us).
 * Outbound (agent → visitor) is already persisted by the
 * OutboxDispatcher before this runs; the visitor's widget receives
 * it either by polling `GET .../messages` or via a websocket push.
 * So `send` just confirms delivery-to-store and emits a realtime
 * event the gateway can forward to the connected widget.
 */
export const WebWidgetAdapter: ChannelAdapter = {
  code: 'web_widget',
  displayName: 'Website chat widget',
  kinds: ['web_chat'],
  capabilities: {
    send_text: true, send_media: true, buttons: true,
    reactions: true, threads: false, read_receipts: true, typing_indicator: true,
  },

  async handleWebhook(): Promise<void> { /* inbound is via widget REST routes */ },

  async send(channel: any, conversation: any, message: any): Promise<NormalizedDelivery> {
    try {
      // Push to any connected widget session over the realtime
      // gateway. The widget also polls, so this is best-effort.
      ;(eventBus as any).emit?.('discuss.widget.outbound', {
        channelId: channel.id,
        conversationId: conversation.id,
        externalConversationId: conversation.externalId,
        message: { id: message.id, body: message.body, attachments: message.attachments, authorType: message.authorType },
      })
      return { externalMessageId: message.id, status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'websiteToken', label: 'Website token', type: 'string', required: true },
        { key: 'allowedOrigins', label: 'Allowed origins (CSV)', type: 'string', required: true },
        { key: 'widgetColor', label: 'Widget color', type: 'string', required: false },
        { key: 'welcomeTitle', label: 'Welcome title', type: 'string', required: false },
      ],
    }
  },
}
