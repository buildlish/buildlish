import { BaseModel, Model } from '@buildlish/core'

/**
 * SurveyInvitation — one issued invitation. Generates a unique token
 * used in the public URL, tracks delivery + opens + completion, and
 * carries optional context (related record) so that an answer can be
 * traced back to "the booking on March 5" or "ticket #1923".
 */
@Model({ tableName: 'survey_invitations', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SurveyInvitation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    surveyId: { type: 'uuid', required: true, reference: { table: 'survey_surveys', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    recipientEmail: { type: 'string', length: 300 },
    recipientName: { type: 'string', length: 200 },
    recipientPhone: { type: 'string', length: 50 },
    recipientLocale: { type: 'string', length: 10 },
    token: { type: 'string', required: true, length: 200, unique: true },
    publicUrl: { type: 'string', length: 1000 },
    channel: {
      type: 'enum', enumName: 'survey_invitation_channel_enum',
      enum: ['email', 'sms', 'whatsapp', 'in_app', 'manual_link', 'qr_code', 'embedded_widget'],
      default: 'email',
    },
    state: {
      type: 'enum', enumName: 'survey_invitation_state_enum',
      enum: ['draft', 'queued', 'sent', 'delivered', 'opened', 'started', 'partial', 'completed', 'expired', 'bounced', 'unsubscribed'],
      default: 'draft',
    },
    sentAt: { type: 'datetime' },
    openedAt: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },
    reminderCount: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
    triggeredByEvent: { type: 'string', length: 200 },
    relatedRecordType: { type: 'string', length: 100 },
    relatedRecordId: { type: 'uuid' },
  }
  static indexes = [
    { columns: ['surveyId', 'state'] },
    { columns: ['token'], unique: true },
    { columns: ['recipientEmail'] },
    { columns: ['contactId'] },
    { columns: ['employeeId'] },
    { columns: ['relatedRecordType', 'relatedRecordId'] },
  ]
}
