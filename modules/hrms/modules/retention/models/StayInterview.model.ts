import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Stay interview — proactive conversation conducted while the employee
 * is engaged, NOT on their way out. The book makes the case strongly:
 * "exit interviews tell you why people leave; stay interviews tell you
 * why people stay — and what would make them leave."
 *
 * Standard structured prompts (Beverly Kaye / Sharon Jordan-Evans):
 *   - What do you look forward to when you come to work each day?
 *   - What are you learning here?
 *   - Why do you stay?
 *   - What would make your job more satisfying?
 *   - What talents are not being used in your current role?
 *   - What can I do to keep you / make this a great place to work?
 *   - When was the last time you thought about leaving us?
 */
@Model({
  tableName: 'hr_stay_interviews',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StayInterview extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skipManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    interviewKind: {
      type: 'enum',
      enumName: 'hr_stay_interview_kind_enum',
      enum: ['scheduled_periodic', 'triggered_by_alert', 'post_anniversary', 'post_compensation_review', 'post_role_change', 'manager_initiated', 'hr_initiated', 'employee_initiated', 'critical_hipo_check', 'flight_risk_intervention'],
      default: 'scheduled_periodic',
    },
    triggerAlertId: { type: 'uuid', reference: { table: 'hr_retention_alerts', field: 'id', onDelete: 'SET NULL' } },

    scheduledAt: { type: 'datetime', required: true },
    conductedAt: { type: 'datetime' },
    durationMinutes: { type: 'integer' },
    conductedBy: {
      type: 'enum',
      enumName: 'hr_stay_interview_conducted_by_enum',
      enum: ['manager', 'skip_manager', 'hr_business_partner', 'head_of_function', 'ceo', 'coach', 'external'],
      default: 'manager',
    },

    whatYouLookForwardTo: { type: 'text' },
    whatYouAreLearning: { type: 'text' },
    whyYouStay: { type: 'text' },
    whatWouldMakeJobBetter: { type: 'text' },
    underusedTalents: { type: 'text' },
    whatToKeepYou: { type: 'text' },
    lastConsideredLeaving: { type: 'text' },
    lastConsideredLeavingDaysAgo: { type: 'integer' },
    biggestFrustration: { type: 'text' },
    proudOfMost: { type: 'text' },
    feelingValuedScore: { type: 'integer' },
    feelingSupportedScore: { type: 'integer' },
    feelingChallengedScore: { type: 'integer' },
    feelingHeardScore: { type: 'integer' },
    feelingGrowingScore: { type: 'integer' },
    overallSatisfactionScore: { type: 'integer' },

    selfReportedFlightRisk: {
      type: 'enum',
      enumName: 'hr_stay_interview_flight_risk_enum',
      enum: ['none', 'low', 'medium', 'high', 'imminent'],
    },
    employeeRecommendsCompany: { type: 'boolean' },
    employeeWouldRehireSelf: { type: 'boolean' },

    keyThemes: { type: 'jsonb' },
    keyRisks: { type: 'jsonb' },
    actionsRequested: { type: 'jsonb' },
    actionsCommitted: { type: 'jsonb' },
    actionsCommittedBy: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    followUpDueDate: { type: 'date' },

    sharedWithEmployeeAt: { type: 'datetime' },
    sharedWithHrAt: { type: 'datetime' },
    isConfidential: { type: 'boolean', default: true },

    state: {
      type: 'enum',
      enumName: 'hr_stay_interview_state_enum',
      enum: ['scheduled', 'in_progress', 'conducted', 'actioned', 'closed', 'cancelled', 'no_show'],
      default: 'scheduled',
      required: true,
    },
    nextInterviewDueDate: { type: 'date' },
    privateHrNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'scheduledAt'] },
    { columns: ['managerEmployeeId'] },
    { columns: ['state'] },
    { columns: ['selfReportedFlightRisk'] },
  ]

  static async actionMarkConducted(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state === 'conducted') continue
      await (this as any).update(id, { state: 'conducted', conductedAt: new Date() })
      eventBus.emit('stay_interview:conducted', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} stay interview(s) conducted`, type: 'success' as const }
  }
}
