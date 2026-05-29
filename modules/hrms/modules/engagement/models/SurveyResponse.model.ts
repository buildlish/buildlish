import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Survey response — one row per (campaign, respondent). The answers
 * jsonb is keyed by question id. Anonymity is enforced at read time
 * by the view layer: when `isAnonymous=true`, queries return the
 * response but scrub `employeeId` in projections to roles below HR.
 *
 * Per-question answers are stored as a jsonb map instead of a child
 * table because typical surveys are 10-20 questions and the join
 * overhead of a child table is wasted; aggregate driver scoring is
 * a single jsonb function call.
 */
@Model({
  tableName: 'hr_survey_responses',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class SurveyResponse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    campaignId: { type: 'uuid', required: true, reference: { table: 'hr_survey_campaigns', field: 'id', onDelete: 'CASCADE' } },
    templateId: { type: 'uuid', required: true, reference: { table: 'hr_survey_templates', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    isAnonymous: { type: 'boolean', default: true },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    locationCode: { type: 'string', length: 100 },
    tenureBucket: { type: 'string', length: 60 },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    invitedAt: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    submittedAt: { type: 'datetime' },
    durationSeconds: { type: 'integer' },

    answers: { type: 'jsonb' },
    freeTextAnswers: { type: 'jsonb' },

    enpsScore: { type: 'integer' },
    enpsCategory: {
      type: 'enum',
      enumName: 'hr_survey_response_enps_cat_enum',
      enum: ['promoter', 'passive', 'detractor'],
    },
    overallScore: { type: 'decimal', precision: 5, scale: 2 },
    driverScores: { type: 'jsonb' },
    sentimentScore: { type: 'decimal', precision: 5, scale: 2 },

    flagForFollowUp: { type: 'boolean', default: false },
    followUpReason: { type: 'string', length: 300 },
    followedUpAt: { type: 'datetime' },
    followedUpByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_survey_response_state_enum',
      enum: ['invited', 'started', 'submitted', 'declined', 'expired'],
      default: 'invited',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['campaignId', 'employeeId'] },
    { columns: ['employeeId', 'submittedAt'] },
    { columns: ['state'] },
    { columns: ['enpsCategory'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'submitted') continue
      await (this as any).update(id, { state: 'submitted', submittedAt: new Date() })
      eventBus.emit('survey_response:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) submitted`, type: 'success' as const }
  }
}
