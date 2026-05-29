import { BaseModel, Model } from '@buildlish/core'

/**
 * YahyaConversation — a session anchored at (channel, peer).
 *
 * Equivalent to one Slack DM thread, one WhatsApp chat with a
 * customer, one Telegram conversation. Persists agent state across
 * messages so the LLM can refer to earlier exchanges.
 *
 * `peerRef` is whatever the channel uses to address the *other side*
 * of the conversation — for a Slack DM that's the channel id (which
 * Slack returns as a `D...` value), for a Slack channel it's the
 * channel id, for WhatsApp it's the peer phone. Combined with
 * `channelId` it forms the unique conversation key.
 */
@Model({
  tableName: 'yahya_conversations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A persistent conversation per (channel, peer). Holds agent state across messages.',
    module: 'yahya',
    nameField: 'title',
    summaryFields: ['channelId', 'peerRef', 'agentCode', 'lastMessageAt', 'status'],
  },
})
export class YahyaConversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channelId: { type: 'uuid', required: true, reference: { table: 'yahya_channels', onDelete: 'CASCADE' } },
    peerRef: { type: 'string', required: true, length: 200, help: 'Platform identifier for the other side of the conversation.' },

    title: { type: 'string', length: 200, help: 'Optional user-friendly label.' },

    /** The agent currently bound to this conversation. Falls back to
     *  channel.defaultAgentCode when null. */
    agentCode: { type: 'string', length: 100 },

    /** Identity that "owns" the conversation — populated once the peer
     *  is recognised. Without an identity, the conversation runs in
     *  guest mode (read-only, no destructive tools). */
    identityId: { type: 'uuid', reference: { table: 'yahya_identities', onDelete: 'SET NULL' } },

    /** Per-conversation memory the agent loop reads/writes between turns. */
    memory: { type: 'jsonb' },

    status: {
      type: 'enum',
      enum: ['active', 'paused', 'archived'],
      default: 'active',
    },
    lastMessageAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['channelId', 'peerRef'], unique: true },
    { columns: ['identityId'] },
    { columns: ['lastMessageAt'] },
  ]
}
