import { BaseModel, Model } from '@buildlish/core'

/**
 * ColAction — one contact attempt or system action on a case. Email
 * reminder, dunning letter, phone call, SMS, registered letter, legal
 * referral, agency hand-off, manager escalation. Drives the case
 * timeline and the "next due action" counter.
 */
@Model({ tableName: 'col_actions', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class ColAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    caseId: { type: 'uuid', required: true, reference: { table: 'col_cases', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    actionKind: {
      type: 'enum', enumName: 'col_action_kind_enum',
      enum: ['friendly_reminder_email', 'dunning_letter_email', 'final_demand_email', 'sms_reminder', 'whatsapp_reminder', 'phone_call', 'voicemail', 'registered_letter', 'in_person_visit', 'meeting_held', 'auto_statement_sent', 'late_interest_applied', 'late_fee_applied', 'credit_hold_placed', 'credit_hold_lifted', 'referred_to_agency', 'referred_to_legal', 'manager_escalation', 'write_off_proposed', 'write_off_approved', 'manual_note', 'system_event'],
      required: true, default: 'friendly_reminder_email',
    },
    channel: {
      type: 'enum', enumName: 'col_action_channel_enum',
      enum: ['email', 'sms', 'whatsapp', 'phone', 'letter', 'in_person', 'system', 'agency_portal'],
      default: 'email',
    },
    direction: {
      type: 'enum', enumName: 'col_action_direction_enum',
      enum: ['outbound', 'inbound', 'internal_note', 'system'],
      default: 'outbound',
    },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    scheduledFor: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    performedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    subject: { type: 'string', length: 300 },
    body: { type: 'text' },
    templateId: { type: 'uuid' },
    outcome: {
      type: 'enum', enumName: 'col_action_outcome_enum',
      enum: ['delivered', 'opened', 'bounced', 'no_answer', 'left_message', 'spoke_to_customer', 'promise_to_pay_obtained', 'dispute_raised', 'request_more_info', 'requested_payment_plan', 'agreed_to_pay', 'refused_to_pay', 'wrong_contact', 'undeliverable', 'pending'],
    },
    callDurationSeconds: { type: 'integer' },
    callRecordingUrl: { type: 'string', length: 1000 },
    attachmentUrl: { type: 'string', length: 1000 },
    relatedEmailMessageId: { type: 'string', length: 300 },
    relatedSmsMessageId: { type: 'uuid' },
    costAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['caseId', 'occurredAt'] },
    { columns: ['actionKind', 'occurredAt'] },
    { columns: ['performedByUserId', 'occurredAt'] },
    { columns: ['scheduledFor'] },
  ]
}
