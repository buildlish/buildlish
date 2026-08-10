import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskQueue — a routing destination: "Billing", "Technical", "Sales
 * inquiries", "VIP customers". Each queue has its own intake email,
 * assigned agents, SLA, and business hours.
 */
@Model({
  tableName: 'helpdesk_queues',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskQueue extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    intakeKind: {
      type: 'enum',
      enumName: 'helpdesk_queue_intake_kind_enum',
      enum: ['general', 'billing', 'technical', 'sales', 'shipping', 'returns', 'vip', 'partner', 'internal_it', 'custom'],
      required: true,
      default: 'general',
    },

    intakeEmail: { type: 'string', length: 300 },
    intakePhone: { type: 'string', length: 50 },
    intakeWhatsappNumber: { type: 'string', length: 50 },
    intakePortalCategory: { type: 'string', length: 60 },

    leaderUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    agentUserIds: { type: 'jsonb' },                                            // [user ids]
    backupQueueId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },

    assignmentRule: {
      type: 'enum',
      enumName: 'helpdesk_queue_assignment_rule_enum',
      enum: ['round_robin', 'load_balanced', 'skill_match', 'highest_priority_first', 'auto_ai', 'manual'],
      default: 'round_robin',
    },

    slaPolicyId: { type: 'uuid', reference: { table: 'helpdesk_sla_policies', field: 'id', onDelete: 'SET NULL' } },
    businessHoursCalendarRef: { type: 'string', length: 100 },

    // ─── Branding / UX ─────────────────────────────────────────────
    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },

    // ─── Aggregates (cached) ────────────────────────────────────────
    openTicketCount: { type: 'integer', default: 0 },
    overdueTicketCount: { type: 'integer', default: 0 },
    avgFirstResponseMinutes: { type: 'decimal', precision: 9, scale: 2 },
    avgResolutionHours: { type: 'decimal', precision: 9, scale: 2 },
    customerSatisfactionPct: { type: 'decimal', precision: 5, scale: 2 },

    isActive: { type: 'boolean', default: true, required: true },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['intakeKind', 'isActive'] },
    { columns: ['leaderUserId'] },
  ]
}
