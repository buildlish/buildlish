import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * HelpdeskTicket — one customer issue, conversation, or request. State
 * walks new → triaged → in_progress → pending_customer → resolved →
 * closed. Reopening loops back to in_progress.
 *
 * Multi-channel intake: a single Ticket may have come in via email,
 * phone, chat, WhatsApp, or portal — captured in `intakeChannel` for
 * analytics; the conversation thread is in HelpdeskTicketMessage rows.
 */
@Model({
  tableName: 'helpdesk_tickets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskTicket extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // TKT-2026-00001
    subject: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    // ─── Customer ───────────────────────────────────────────────────
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerCompanyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerEmail: { type: 'string', length: 300 },
    customerName: { type: 'string', length: 200 },
    customerPhone: { type: 'string', length: 50 },
    customerLocale: { type: 'string', length: 10 },
    customerSegment: { type: 'string', length: 60 },                            // 'enterprise','smb','vip','free_tier'

    // ─── Routing ────────────────────────────────────────────────────
    queueId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },
    assigneeUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assignedAt: { type: 'datetime' },
    teamUserIds: { type: 'jsonb' },                                             // collaborators

    // ─── Triage ─────────────────────────────────────────────────────
    priority: {
      type: 'enum',
      enumName: 'helpdesk_ticket_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'critical'],
      default: 'normal',
      required: true,
    },
    severity: {
      type: 'enum',
      enumName: 'helpdesk_ticket_severity_enum',
      enum: ['sev_1', 'sev_2', 'sev_3', 'sev_4', 'sev_5'],
      default: 'sev_3',
    },
    ticketKind: {
      type: 'enum',
      enumName: 'helpdesk_ticket_kind_enum',
      enum: ['question', 'bug', 'feature_request', 'complaint', 'incident', 'request', 'order_issue', 'billing', 'refund', 'shipping', 'returns', 'how_to', 'feedback', 'other'],
      default: 'question',
      required: true,
    },
    tags: { type: 'jsonb' },                                                    // free-form

    // ─── Intake context ─────────────────────────────────────────────
    intakeChannel: {
      type: 'enum',
      enumName: 'helpdesk_ticket_intake_channel_enum',
      enum: ['email', 'portal', 'chat_widget', 'whatsapp', 'phone', 'sms', 'twitter', 'instagram', 'facebook', 'api', 'manual', 'forwarded'],
      default: 'email',
      required: true,
    },
    intakeEmailMessageId: { type: 'string', length: 300 },
    intakeUserAgent: { type: 'string', length: 500 },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'helpdesk_ticket_state_enum',
      enum: ['new', 'triaged', 'in_progress', 'pending_customer', 'pending_internal', 'on_hold', 'resolved', 'closed', 'cancelled', 'spam'],
      default: 'new',
      required: true,
    },
    firstResponseAt: { type: 'datetime' },
    lastReplyAt: { type: 'datetime' },
    resolvedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },
    reopenedAt: { type: 'datetime' },

    // ─── SLA tracking ──────────────────────────────────────────────
    slaPolicyId: { type: 'uuid', reference: { table: 'helpdesk_sla_policies', field: 'id', onDelete: 'SET NULL' } },
    firstResponseDueAt: { type: 'datetime' },
    nextResponseDueAt: { type: 'datetime' },
    resolutionDueAt: { type: 'datetime' },
    slaState: {
      type: 'enum',
      enumName: 'helpdesk_ticket_sla_state_enum',
      enum: ['on_track', 'at_risk', 'breached', 'paused', 'na'],
      default: 'on_track',
    },
    slaPausedAt: { type: 'datetime' },

    // ─── Public share ───────────────────────────────────────────────
    publicToken: { type: 'string', length: 100, unique: true },
    publicUrl: { type: 'string', length: 500 },
    customerLastViewedAt: { type: 'datetime' },

    // ─── Related records (CRM, sales, billing) ─────────────────────
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    crmLeadId: { type: 'uuid', reference: { table: 'crm_leads', field: 'id', onDelete: 'SET NULL' } },
    relatedTicketIds: { type: 'jsonb' },                                        // [linked ticket ids]
    parentTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },

    // ─── Resolution outcome ────────────────────────────────────────
    resolutionCode: { type: 'string', length: 60 },                             // 'fixed','answered','duplicate','wont_fix','refunded'
    resolutionNote: { type: 'text' },
    resolvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── AI ────────────────────────────────────────────────────────
    aiSuggestedQueueId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },
    aiSuggestedPriority: { type: 'string', length: 20 },
    aiSentiment: {
      type: 'enum',
      enumName: 'helpdesk_ticket_ai_sentiment_enum',
      enum: ['very_negative', 'negative', 'neutral', 'positive', 'very_positive', 'unknown'],
      default: 'unknown',
    },
    aiCategorySuggestion: { type: 'string', length: 100 },
    aiSummary: { type: 'text' },

    // ─── Telemetry ─────────────────────────────────────────────────
    messageCount: { type: 'integer', default: 0 },
    reopenCount: { type: 'integer', default: 0 },
    timeOnIssueMinutes: { type: 'integer' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['queueId', 'state'] },
    { columns: ['assigneeUserId', 'state'] },
    { columns: ['customerContactId'] },
    { columns: ['customerEmail'] },
    { columns: ['state', 'priority'] },
    { columns: ['slaState'] },
    { columns: ['firstResponseDueAt', 'state'] },
    { columns: ['resolutionDueAt', 'state'] },
    { columns: ['publicToken'], unique: true },
    { columns: ['intakeChannel'] },
    { columns: ['salesOrderId'] },
    { columns: ['invoiceId'] },
  ]

  static async actionAssign(ids: string[], assigneeUserId: string) {
    for (const id of ids) {
      await (this as any).update(id, { assigneeUserId, assignedAt: new Date() })
      eventBus.emit('helpdesk:ticket_assigned', { id, assigneeUserId })
    }
    return { effect: 'reload' as const, message: `${ids.length} ticket(s) assigned`, type: 'success' as const }
  }

  static async actionResolve(ids: string[], resolutionCode?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'resolved', resolvedAt: now, resolutionCode })
      eventBus.emit('helpdesk:ticket_resolved', { id, resolutionCode })
    }
    return { effect: 'reload' as const, message: `${ids.length} ticket(s) resolved`, type: 'success' as const }
  }

  static async actionReopen(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t) continue
      await (this as any).update(id, { state: 'in_progress', reopenedAt: new Date(), reopenCount: (t.reopenCount || 0) + 1 })
      eventBus.emit('helpdesk:ticket_reopened', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} ticket(s) reopened`, type: 'warning' as const }
  }
}
