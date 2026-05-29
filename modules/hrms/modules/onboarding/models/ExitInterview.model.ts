import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Exit interview — captured at offboarding. Stores both the structured
 * scored answers (anonymised in aggregate reports) and the open-text
 * voice-of-the-leaver. The boolean `eligibleForRehire` and the reasons
 * jsonb are what surface in the leavers analytics dashboard.
 */
@Model({
  tableName: 'hr_exit_interviews',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExitInterview extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    planId: { type: 'uuid', reference: { table: 'hr_onboarding_plans', field: 'id', onDelete: 'SET NULL' } },
    interviewedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    interviewType: {
      type: 'enum',
      enumName: 'hr_exit_interview_type_enum',
      enum: ['voluntary_resignation', 'involuntary_termination', 'end_of_contract', 'retirement', 'redundancy', 'death', 'transfer', 'other'],
      required: true,
    },
    method: {
      type: 'enum',
      enumName: 'hr_exit_interview_method_enum',
      enum: ['in_person', 'video_call', 'phone', 'self_survey', 'no_response', 'written'],
      default: 'video_call',
    },

    noticePeriodDays: { type: 'integer' },
    noticeStartDate: { type: 'date' },
    lastWorkingDate: { type: 'date' },
    interviewDate: { type: 'date' },

    primaryReason: {
      type: 'enum',
      enumName: 'hr_exit_interview_reason_enum',
      enum: ['compensation', 'career_growth', 'manager', 'work_life_balance', 'role_fit', 'culture', 'health', 'family', 'relocation', 'better_opportunity', 'startup_venture', 'further_education', 'company_decision', 'performance', 'restructuring', 'other'],
    },
    secondaryReasons: { type: 'jsonb' },

    overallSatisfaction: { type: 'decimal', precision: 5, scale: 2 },
    managerSatisfaction: { type: 'decimal', precision: 5, scale: 2 },
    compensationSatisfaction: { type: 'decimal', precision: 5, scale: 2 },
    cultureSatisfaction: { type: 'decimal', precision: 5, scale: 2 },
    growthSatisfaction: { type: 'decimal', precision: 5, scale: 2 },
    enpsScore: { type: 'integer' },
    wouldRecommend: { type: 'boolean' },

    whatWorked: { type: 'text' },
    whatDidnt: { type: 'text' },
    suggestions: { type: 'text' },
    competitorJoining: { type: 'string', length: 200 },
    competitorRoleLevel: { type: 'string', length: 100 },
    competitorComp: { type: 'decimal', precision: 18, scale: 2 },
    competitorCurrencyCode: { type: 'string', length: 10 },

    eligibleForRehire: { type: 'boolean' },
    rehireRecommendation: { type: 'text' },
    knowledgeTransferStatus: {
      type: 'enum',
      enumName: 'hr_exit_kt_status_enum',
      enum: ['not_started', 'in_progress', 'completed', 'not_required'],
      default: 'not_started',
    },
    handoverDocumentUrl: { type: 'string', length: 500 },

    privateHrNote: { type: 'text' },
    sharedWithManager: { type: 'boolean', default: false },
    anonymisedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_exit_interview_state_enum',
      enum: ['scheduled', 'in_progress', 'completed', 'declined', 'no_show', 'cancelled'],
      default: 'scheduled',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId'] },
    { columns: ['interviewType'] },
    { columns: ['primaryReason'] },
    { columns: ['state'] },
    { columns: ['interviewDate'] },
  ]

  static async actionMarkCompleted(ids: string[]) {
    for (const id of ids) {
      const i: any = await (this as any).findById(id)
      if (!i || i.state === 'completed') continue
      await (this as any).update(id, { state: 'completed' })
      eventBus.emit('exit_interview:completed', { id, ...i })
    }
    return { effect: 'reload' as const, message: `${ids.length} exit interview(s) completed`, type: 'success' as const }
  }
}
