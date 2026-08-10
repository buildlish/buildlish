import { BaseModel, Model } from '@buildlish/core'

/**
 * HelpdeskSlaPolicy — declarative SLA: "high-priority must be answered
 * within 1h and resolved within 8h during business hours". Policies
 * attach to queues OR match a predicate (customer segment / priority
 * level).
 */
@Model({
  tableName: 'helpdesk_sla_policies',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HelpdeskSlaPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ─── Targets (in minutes during business hours) ────────────────
    firstResponseTargetMinutes: { type: 'integer' },
    nextResponseTargetMinutes: { type: 'integer' },
    resolutionTargetMinutes: { type: 'integer' },

    // ─── Scope ──────────────────────────────────────────────────────
    appliesToPriority: { type: 'tags' },                                        // ['high','urgent']
    appliesToCustomerSegments: { type: 'jsonb' },
    appliesToQueueCodes: { type: 'jsonb' },
    matchPredicate: { type: 'jsonb' },                                          // declarative DSL

    // ─── Schedule ──────────────────────────────────────────────────
    businessHoursOnly: { type: 'boolean', default: true },
    businessHoursCalendarRef: { type: 'string', length: 100 },                  // calendar id
    pauseOnPendingCustomer: { type: 'boolean', default: true },                 // stop the clock while waiting on customer

    // ─── Escalation rules ──────────────────────────────────────────
    breachEscalationLevels: { type: 'jsonb' },
    /**
     * [{ atPctOfTarget: 80, action: 'notify_assignee' },
     *  { atPctOfTarget: 100, action: 'reassign_to_manager' },
     *  { atPctOfTarget: 150, action: 'notify_vp' }]
     */

    isActive: { type: 'boolean', default: true, required: true },
    priority: { type: 'integer', default: 100 },                                // lower wins when multiple match
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive', 'priority'] },
  ]
}
