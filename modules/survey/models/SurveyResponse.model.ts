import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * SurveyResponse — one respondent's submission of a survey. Holds the
 * aggregate score, NPS bucket, completion timing, and the link back to
 * the invitation/contact/employee. Per-question answers live in
 * `survey_answers`.
 */
@Model({ tableName: 'survey_responses', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyResponse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    surveyId: { type: 'uuid', required: true, reference: { table: 'survey_surveys', field: 'id', onDelete: 'CASCADE' } },
    invitationId: { type: 'uuid', reference: { table: 'survey_invitations', field: 'id', onDelete: 'SET NULL' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    respondentEmail: { type: 'string', length: 300 },
    respondentName: { type: 'string', length: 200 },
    respondentLocale: { type: 'string', length: 10 },
    isAnonymous: { type: 'boolean', default: false },
    state: {
      type: 'enum', enumName: 'survey_response_state_enum',
      enum: ['in_progress', 'partial', 'completed', 'discarded', 'flagged'],
      required: true, default: 'in_progress',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    durationSeconds: { type: 'integer' },
    completionPct: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    totalScore: { type: 'decimal', precision: 9, scale: 4 },
    maxPossibleScore: { type: 'decimal', precision: 9, scale: 4 },
    passed: { type: 'boolean' },
    npsRating: { type: 'integer' },
    npsBucket: {
      type: 'enum', enumName: 'survey_response_nps_bucket_enum',
      enum: ['promoter', 'passive', 'detractor', 'na'],
    },
    csatRating: { type: 'integer' },
    cesRating: { type: 'integer' },
    sentimentScore: { type: 'decimal', precision: 5, scale: 4 },
    sentimentLabel: {
      type: 'enum', enumName: 'survey_response_sentiment_enum',
      enum: ['very_positive', 'positive', 'neutral', 'negative', 'very_negative', 'mixed'],
    },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    deviceKind: {
      type: 'enum', enumName: 'survey_response_device_kind_enum',
      enum: ['desktop', 'mobile', 'tablet', 'kiosk', 'unknown'],
    },
    geolocationCountry: { type: 'string', length: 2 },
    geolocationCity: { type: 'string', length: 120 },
    triggerRecordType: { type: 'string', length: 100 },
    triggerRecordId: { type: 'uuid' },
    followUpRequired: { type: 'boolean', default: false },
    followUpAssignedToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    followUpNotes: { type: 'text' },
    rawPayload: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['surveyId', 'state'] },
    { columns: ['invitationId'] },
    { columns: ['contactId'] },
    { columns: ['employeeId'] },
    { columns: ['npsBucket'] },
    { columns: ['completedAt'] },
  ]

  static async actionMarkFollowUp(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { followUpRequired: true })
      eventBus.emit('survey:follow_up_flagged', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} response(s) flagged for follow-up`, type: 'info' as const }
  }
}
