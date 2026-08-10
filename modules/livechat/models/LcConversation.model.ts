import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * LcConversation — one chat session between a visitor and the team
 * (and/or the bot). Carries assignment, state, response-time SLAs,
 * CSAT, and the optional escalated helpdesk ticket.
 */
@Model({ tableName: 'lc_conversations', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LcConversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    channelId: { type: 'uuid', required: true, reference: { table: 'lc_channels', field: 'id', onDelete: 'CASCADE' } },
    visitorId: { type: 'uuid', required: true, reference: { table: 'lc_visitors', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum', enumName: 'lc_conversation_state_enum',
      enum: ['queued', 'with_bot', 'awaiting_agent', 'with_agent', 'awaiting_visitor', 'on_hold', 'resolved', 'closed', 'abandoned', 'spam'],
      required: true, default: 'queued',
    },
    priority: {
      type: 'enum', enumName: 'lc_conversation_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    assignedAgentUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assignedTeamCode: { type: 'string', length: 60 },
    botFlowId: { type: 'uuid', reference: { table: 'lc_bot_flows', field: 'id', onDelete: 'SET NULL' } },
    botFlowCurrentStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    botHandedOffAt: { type: 'datetime' },
    queuedAt: { type: 'datetime' },
    firstAgentResponseAt: { type: 'datetime' },
    firstResponseSeconds: { type: 'integer' },
    resolvedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },
    handleTimeSeconds: { type: 'integer' },
    subject: { type: 'string', length: 500 },
    initialPageUrl: { type: 'string', length: 1000 },
    referrerUrl: { type: 'string', length: 1000 },
    messagesCount: { type: 'integer', default: 0 },
    visitorMessagesCount: { type: 'integer', default: 0 },
    agentMessagesCount: { type: 'integer', default: 0 },
    botMessagesCount: { type: 'integer', default: 0 },
    csatRating: { type: 'integer' },
    csatComment: { type: 'text' },
    csatRequestedAt: { type: 'datetime' },
    csatSubmittedAt: { type: 'datetime' },
    sentimentLabel: {
      type: 'enum', enumName: 'lc_conversation_sentiment_enum',
      enum: ['very_positive', 'positive', 'neutral', 'negative', 'very_negative', 'mixed'],
    },
    sentimentScore: { type: 'decimal', precision: 5, scale: 4 },
    detectedLocale: { type: 'string', length: 10 },
    detectedIntent: { type: 'string', length: 200 },
    escalatedTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    relatedOrderId: { type: 'uuid', reference: { table: 'commerce_orders', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'tags' },
    isInternalNote: { type: 'boolean', default: false },
    closeReason: {
      type: 'enum', enumName: 'lc_conversation_close_reason_enum',
      enum: ['issue_resolved', 'visitor_left', 'no_response', 'spam', 'duplicate', 'transferred_to_helpdesk', 'wrong_channel', 'manual_close', 'auto_close'],
    },
    transcriptUrl: { type: 'string', length: 1000 },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['channelId', 'state'] },
    { columns: ['assignedAgentUserId', 'state'] },
    { columns: ['visitorId', 'queuedAt'] },
    { columns: ['contactId'] },
    { columns: ['state', 'priority'] },
  ]

  static async actionAssign(ids: string[], userId: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { assignedAgentUserId: userId, state: 'with_agent', firstAgentResponseAt: now })
      eventBus.emit('livechat:conversation_assigned', { id, userId })
    }
    return { effect: 'reload' as const, message: `${ids.length} conversation(s) assigned`, type: 'success' as const }
  }

  static async actionEscalate(ids: string[]) {
    for (const id of ids) eventBus.emit('livechat:escalate_to_helpdesk', { id })
    return { effect: 'reload' as const, message: `${ids.length} conversation(s) queued for escalation`, type: 'info' as const }
  }

  static async actionClose(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'closed', closedAt: now, closeReason: reason ?? 'manual_close' })
      eventBus.emit('livechat:conversation_closed', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} conversation(s) closed`, type: 'success' as const }
  }
}
