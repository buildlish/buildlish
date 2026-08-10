import { BaseModel, Model } from '@buildlish/core'

/**
 * EsignReminder — scheduled nudge for an outstanding signer. Created on
 * envelope send per the envelope's reminderCadence, fired by the cron
 * worker, then marked sent. Manual reminders also land here.
 */
@Model({ tableName: 'esign_reminders', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EsignReminder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    envelopeId: { type: 'uuid', required: true, reference: { table: 'esign_envelopes', field: 'id', onDelete: 'CASCADE' } },
    signerId: { type: 'uuid', reference: { table: 'esign_signers', field: 'id', onDelete: 'CASCADE' } },
    scheduledAt: { type: 'datetime', required: true },
    sentAt: { type: 'datetime' },
    channel: {
      type: 'enum', enumName: 'esign_reminder_channel_enum',
      enum: ['email', 'sms', 'whatsapp', 'push', 'phone_call'],
      default: 'email',
    },
    triggerKind: {
      type: 'enum', enumName: 'esign_reminder_trigger_kind_enum',
      enum: ['scheduled', 'manual', 'expiry_warning', 'final_call'],
      default: 'scheduled',
    },
    state: {
      type: 'enum', enumName: 'esign_reminder_state_enum',
      enum: ['queued', 'sent', 'delivered', 'opened', 'failed', 'skipped'],
      default: 'queued',
    },
    failureReason: { type: 'string', length: 500 },
    subject: { type: 'string', length: 300 },
    body: { type: 'text' },
  }
  static indexes = [
    { columns: ['envelopeId', 'state'] },
    { columns: ['scheduledAt', 'state'] },
    { columns: ['signerId'] },
  ]
}
