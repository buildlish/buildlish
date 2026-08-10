import { BaseModel, Model } from '@buildlish/core'

/**
 * TwilioConnection — 1:1 extension of a `discuss_channels` row for
 * a Twilio-backed channel (SMS, or WhatsApp-via-Twilio). Holds the
 * account credentials and the sending identity.
 */
@Model({
  tableName: 'twilio_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Twilio account credentials for an SMS / WhatsApp channel.',
    module: 'discuss.twilio',
    nameField: 'fromNumber',
  },
})
export class TwilioConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    accountSid: { type: 'string', length: 60, required: true },
    authToken: { type: 'text', required: true, help: 'Also used to verify X-Twilio-Signature.' },
    /** Either a from number or a messaging service handles routing. */
    fromNumber: { type: 'string', length: 30 },
    messagingServiceSid: { type: 'string', length: 60 },
    /** sms (default) or whatsapp (Twilio WhatsApp sender). */
    medium: {
      type: 'enum',
      enumName: 'twilio_medium',
      enum: ['sms', 'whatsapp'],
      default: 'sms',
    },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['accountSid'] },
  ]
}
