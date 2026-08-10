import { BaseModel, Model } from '@buildlish/core'

/**
 * Message — one inbound or outbound message in a conversation.
 *
 * Author types:
 *   contact — the external party (customer)
 *   user    — an internal human teammate
 *   agent   — Yahya / a sub-agent
 *   system  — automated event (assignment change, SLA breach)
 *
 * The `direction` column is derived but kept explicit for fast
 * filters: 'in' from the workspace's POV (contact → us) vs 'out'
 * (us → contact). Internal messages use 'in' from each peer's POV.
 *
 * Status pipeline: drafted → pending_approval (if channel requires
 * it) → sent → delivered → read. Adapters call back as the
 * recipient platform reports state. Failed messages stay in the
 * thread with `failedAt` set and `status='failed'` so retry is
 * visible.
 */
@Model({
  tableName: 'discuss_messages',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'One inbound or outbound message in a conversation thread.',
    module: 'discuss',
    nameField: 'body',
    summaryFields: ['direction', 'authorType', 'status', 'sentAt'],
  },
})
export class Message extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    conversationId: {
      type: 'uuid',
      required: true,
      reference: { table: 'discuss_conversations', onDelete: 'CASCADE' },
    },
    /** Adapter's message id — used for dedupe on re-deliveries. */
    externalId: { type: 'string', length: 200 },

    direction: {
      type: 'enum',
      enumName: 'discuss_message_direction',
      enum: ['in', 'out'],
      required: true,
    },

    authorType: {
      type: 'enum',
      enumName: 'discuss_message_author_type',
      enum: ['contact', 'user', 'agent', 'system'],
      required: true,
    },
    /** User id, contact id, or agent code depending on type. */
    authorId: { type: 'string', length: 100 },
    /** Display name cached for thread rendering without a join. */
    authorDisplay: { type: 'string', length: 150 },

    body: { type: 'text' },
    bodyHtml: { type: 'text' },

    /** Each: { url, mime, size, name, thumbUrl? } */
    attachments: { type: 'jsonb' },

    /** Message this one quotes / replies to. */
    quotedMessageId: { type: 'uuid', reference: { table: 'discuss_messages', onDelete: 'SET NULL' } },

    /** Each: { emoji, userId, at } */
    reactions: { type: 'jsonb' },

    status: {
      type: 'enum',
      enumName: 'discuss_message_status',
      enum: ['drafted', 'pending_approval', 'sending', 'sent', 'delivered', 'read', 'failed'],
      default: 'drafted',
    },
    sentAt: { type: 'datetime' },
    deliveredAt: { type: 'datetime' },
    readAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    failureReason: { type: 'text' },

    /** For agent-authored messages: which AiRun produced this draft.
     *  Lets the user follow back to the reasoning + tool calls. */
    aiRunId: { type: 'uuid' },
    /** Which skill produced the body (when known). */
    skillCode: { type: 'string', length: 100 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['conversationId'] },
    { columns: ['conversationId', 'externalId'], unique: true },
    { columns: ['direction'] },
    { columns: ['authorType'] },
    { columns: ['status'] },
    { columns: ['sentAt'] },
    { columns: ['aiRunId'] },
  ]
}
