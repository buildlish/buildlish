import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * CrmActivity — calls, meetings, emails, tasks, and notes attached to
 * a lead. Drives the "Next activity" pill on every kanban card and the
 * "Activity log" tab on the lead form. Done activities stay in the log
 * for history; pending ones surface in the user's inbox.
 *
 * Generic enough for any industry: a real-estate agent's "Property
 * showing" is just kind=meeting, a recruiter's "Reference check" is
 * kind=call, a fundraiser's "Send pitch deck" is kind=email.
 */
@Model({
  tableName: 'crm_activities',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CrmActivity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    leadId: { type: 'uuid', required: true,
              reference: { table: 'crm_leads', field: 'id', onDelete: 'CASCADE' } },

    kind: {
      type: 'enum',
      enumName: 'crm_activity_kind_enum',
      enum: ['call', 'meeting', 'email', 'task', 'note', 'demo', 'visit', 'whatsapp', 'sms'],
      default: 'task',
      required: true,
    },

    summary:  { type: 'string', required: true, length: 200 },
    body:     { type: 'text' },

    // Scheduling
    scheduledAt: { type: 'timestamptz', index: true },
    durationMin: { type: 'integer', help: 'Planned or actual duration in minutes' },
    location:    { type: 'string', length: 200,
                   help: 'Physical address, Zoom URL, phone number — kind-dependent' },

    // Outcome
    status: {
      type: 'enum',
      enumName: 'crm_activity_status_enum',
      enum: ['planned', 'done', 'cancelled', 'overdue'],
      default: 'planned',
      required: true,
    },
    outcome: {
      type: 'enum',
      enumName: 'crm_activity_outcome_enum',
      enum: ['none', 'positive', 'neutral', 'negative', 'no_answer', 'rescheduled'],
      default: 'none',
    },
    doneAt:      { type: 'timestamptz' },
    outcomeNote: { type: 'text' },

    // People
    assignedToId: { type: 'uuid',
                    reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    contactId:    { type: 'uuid',
                    reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                    help: 'The person on the other end of this activity' },

    // Reminders
    reminderMinBefore: { type: 'integer', default: 15 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['leadId', 'status'] },
    { columns: ['assignedToId', 'status'] },
    { columns: ['scheduledAt'] },
    { columns: ['kind'] },
  ]

  static async actionMarkDone(ids: string[], outcome?: string, outcomeNote?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, {
        status: 'done',
        doneAt: now,
        outcome: outcome ?? 'positive',
        outcomeNote: outcomeNote ?? null,
      })
      eventBus.emit('crm:activity_done', { id, outcome })
    }
    return { effect: 'reload' as const, message: `${ids.length} activity(ies) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { status: 'cancelled' })
    }
    return { effect: 'reload' as const, message: `${ids.length} activity(ies) cancelled`, type: 'info' as const }
  }

  static async actionReschedule(ids: string[], scheduledAt: string) {
    for (const id of ids) {
      await (this as any).update(id, { scheduledAt: new Date(scheduledAt), status: 'planned' })
    }
    return { effect: 'reload' as const, message: `${ids.length} activity(ies) rescheduled`, type: 'info' as const }
  }
}
