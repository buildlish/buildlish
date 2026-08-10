import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * SurveySurvey — the top-level questionnaire. Owns pages → questions →
 * options. Controls scoring (NPS/CSAT/CES), invitation policy, and the
 * public-link mode. Can be hooked to a related record type (booking,
 * ticket, training session) to fire automatic post-event surveys.
 */
@Model({ tableName: 'survey_surveys', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class SurveySurvey extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    title: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    intent: {
      type: 'enum', enumName: 'survey_intent_enum',
      enum: ['nps', 'csat', 'ces', 'employee_engagement', 'review_360', 'pulse', 'lead_capture', 'event_feedback', 'training_evaluation', 'exit_interview', 'onboarding_check', 'product_research', 'generic'],
      required: true, default: 'generic',
    },
    state: {
      type: 'enum', enumName: 'survey_state_enum',
      enum: ['draft', 'active', 'paused', 'closed', 'archived'],
      required: true, default: 'draft',
    },
    accessMode: {
      type: 'enum', enumName: 'survey_access_mode_enum',
      enum: ['public_link', 'invitation_only', 'embedded', 'internal_only', 'kiosk'],
      default: 'invitation_only',
    },
    anonymousResponses: { type: 'boolean', default: false },
    allowMultipleSubmissionsPerUser: { type: 'boolean', default: false },
    requireAuthentication: { type: 'boolean', default: false },
    randomizeQuestionOrder: { type: 'boolean', default: false },
    showProgressBar: { type: 'boolean', default: true },
    showQuestionNumbers: { type: 'boolean', default: true },
    timeLimitMinutes: { type: 'integer' },
    passingScore: { type: 'decimal', precision: 7, scale: 2 },
    isScored: { type: 'boolean', default: false },
    thankYouMessage: { type: 'text' },
    redirectUrlAfterSubmit: { type: 'string', length: 1000 },
    coverImageUrl: { type: 'string', length: 1000 },
    brandingThemeJson: { type: 'jsonb' },
    languagesSupported: { type: 'jsonb' },
    defaultLocale: { type: 'string', length: 10, default: 'en' },
    publicUrl: { type: 'string', length: 1000 },
    publicSlug: { type: 'string', length: 200, unique: true },
    opensAt: { type: 'datetime' },
    closesAt: { type: 'datetime' },
    responsesCount: { type: 'integer', default: 0 },
    completionRatePct: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    npsScore: { type: 'decimal', precision: 5, scale: 2 },
    csatScore: { type: 'decimal', precision: 5, scale: 2 },
    averageScore: { type: 'decimal', precision: 7, scale: 2 },
    triggerRecordType: { type: 'string', length: 100 },
    sendOnEventName: { type: 'string', length: 200 },
    sendDelayMinutes: { type: 'integer' },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['state', 'intent'] },
    { columns: ['ownerUserId'] },
  ]

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'active' })
      eventBus.emit('survey:published', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} survey(s) published`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'closed' })
      eventBus.emit('survey:closed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} survey(s) closed`, type: 'warning' as const }
  }
}
