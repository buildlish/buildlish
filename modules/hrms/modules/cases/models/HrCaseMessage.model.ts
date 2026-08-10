import { BaseModel, Model } from '@buildlish/core'

/**
 * HrCaseMessage — one message in the case thread. Two audiences:
 * `public` messages are shown to the reporter; `internal` messages
 * are HR-only (case notes, escalation rationale, investigation
 * observations). The AI-drafted reply lives here too as a
 * `draft_by_ai` message that HR either sends or edits.
 */
@Model({
  tableName: 'hr_case_messages',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A single message in an HR case thread (public reply, internal note, or AI-drafted reply).',
    module: 'hrms.cases',
    nameField: 'body',
    summaryFields: ['caseId', 'authorEmployeeId', 'audience', 'kind', 'sentAt'],
  },
})
export class HrCaseMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    caseId: { type: 'uuid', required: true, reference: { table: 'hr_cases', field: 'id', onDelete: 'CASCADE' } },
    authorEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    authorKind: {
      type: 'enum',
      enumName: 'hr_case_message_author_kind_enum',
      enum: ['reporter', 'assigned_hr', 'escalated_hr', 'legal', 'external_party', 'ai_assistant', 'system'],
      required: true,
    },
    audience: {
      type: 'enum',
      enumName: 'hr_case_message_audience_enum',
      enum: ['public', 'internal_hr', 'legal_only', 'investigators_only'],
      default: 'public',
    },
    kind: {
      type: 'enum',
      enumName: 'hr_case_message_kind_enum',
      enum: ['reply', 'internal_note', 'system_event', 'escalation', 'resolution', 'ai_draft', 'ai_suggestion', 'attachment_only'],
      default: 'reply',
    },
    body: { type: 'text' },
    bodyHtml: { type: 'text' },
    attachmentDocumentIds: { type: 'jsonb' },
    sentAt: { type: 'datetime' },
    readByReporterAt: { type: 'datetime' },
    readByAssigneeAt: { type: 'datetime' },
    aiSourceArticleIds: { type: 'jsonb', help: 'Knowledge articles the AI drew from when drafting.' },
    aiConfidence: { type: 'decimal', precision: 4, scale: 3 },
    editedFromAiDraft: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['caseId', 'sentAt'] },
    { columns: ['authorEmployeeId'] },
    { columns: ['kind'] },
  ]
}
