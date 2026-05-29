import { BaseModel, Model } from '@buildlish/core'

/**
 * YahyaMessage — one inbound or outbound message on a conversation.
 *
 * Append-only audit of every message that crossed the gateway.
 * `runId` links to the AiRun that processed an inbound message (or
 * the one whose tool call produced an outbound one), closing the
 * loop for P5 attribution: from a Slack message you can navigate
 * to the agent run, the tools it called, and the records it touched.
 *
 * `externalId` is the platform's message id — used to dedupe webhook
 * retries (Slack at-least-once-delivers and you will see duplicates).
 */
@Model({
  tableName: 'yahya_messages',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Inbound or outbound message on a yahya conversation, linked to the AiRun that handled it.',
    module: 'yahya',
    nameField: 'id',
    summaryFields: ['conversationId', 'direction', 'kind', 'identityId', 'runId', 'createdAt'],
  },
})
export class YahyaMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    conversationId: { type: 'uuid', required: true, reference: { table: 'yahya_conversations', onDelete: 'CASCADE' } },
    channelId: { type: 'uuid', required: true, reference: { table: 'yahya_channels', onDelete: 'CASCADE' } },

    direction: { type: 'enum', enum: ['in', 'out'], required: true },
    kind: { type: 'enum', enum: ['text', 'image', 'file', 'audio', 'system', 'approval'], default: 'text' },

    /** Platform message id — primary key for dedupe across webhook retries. */
    externalId: { type: 'string', length: 200 },
    /** Platform user id of the sender (channel-space). Use YahyaIdentity to map back to a Buildlish user. */
    fromExternalId: { type: 'string', length: 200 },

    /** When recognised, the Buildlish user the message is attributed to. */
    identityId: { type: 'uuid', reference: { table: 'yahya_identities', onDelete: 'SET NULL' } },

    body: { type: 'text' },
    /** Attachments / structured blocks the channel adapter produced. */
    payload: { type: 'jsonb' },

    /** The AiRun that processed this message (inbound) or produced it (outbound). */
    runId: { type: 'uuid' },

    /** Set true when this is an outbound approval prompt; the agent loop
     *  waits for an inbound reply that references this id. */
    awaitingApproval: { type: 'boolean', default: false },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['channelId', 'externalId'], unique: true },
    { columns: ['conversationId', 'createdAt'] },
    { columns: ['runId'] },
    { columns: ['awaitingApproval'] },
  ]
}
