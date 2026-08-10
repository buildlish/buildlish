import type { ChannelAdapter, NormalizedDelivery } from '../AdapterRegistry'
import type { Channel as ChannelRow } from '../../models/Channel.model'
import type { Conversation as ConversationRow } from '../../models/Conversation.model'
import type { Message as MessageRow } from '../../models/Message.model'

/**
 * InternalAdapter — for `kind=internal_team` and `internal_dm`
 * channels. Pure in-process: send() is a no-op because the
 * recipient is reading from the same database; inbound comes via
 * the normal route handler not a webhook.
 *
 * Outbound from this adapter just marks the message `sent` and
 * flips delivery state via the existing eventBus push. The
 * websocket bridge picks up `discuss.message.outbound` and
 * forwards to connected clients — handled by the gateway, not
 * here.
 */
export const InternalAdapter: ChannelAdapter = {
  code: 'internal',
  displayName: 'Internal team chat',
  kinds: ['internal_team', 'internal_dm'],
  capabilities: {
    send_text: true,
    send_media: true,
    buttons: true,
    reactions: true,
    threads: true,
    read_receipts: true,
    typing_indicator: true,
  },

  async handleWebhook(): Promise<void> {
    // Internal channels don't get external webhooks.
  },

  async send(
    _channel: ChannelRow,
    _conversation: ConversationRow,
    message: MessageRow,
  ): Promise<NormalizedDelivery> {
    return {
      externalMessageId: String(message.id),
      status: 'sent',
      sentAt: new Date().toISOString(),
      deliveredAt: new Date().toISOString(),
    }
  },
}
