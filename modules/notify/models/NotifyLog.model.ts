import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'notify_logs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class NotifyLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What was sent
    templateCode: { type: 'string', length: 100 },
    channel: {
      type: 'enum',
      enumName: 'notify_channel_enum',
      enum: ['in_app', 'email', 'sms', 'push'],
      required: true,
    },

    // Who received it
    recipientId: { type: 'uuid' },
    recipientAddress: { type: 'string', length: 255 }, // email or phone

    // Rendered content
    subject: { type: 'string', length: 500 },
    body: { type: 'text' },

    // Delivery status
    status: {
      type: 'enum',
      enumName: 'notify_status_enum',
      enum: ['pending', 'sent', 'delivered', 'failed', 'bounced'],
      default: 'pending',
      required: true,
    },
    error: { type: 'text' },

    // Context
    model: { type: 'string', length: 100 },
    recordId: { type: 'string', length: 100 },
    metadata: { type: 'json' }, // message-id, provider response, etc.

    sentAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['templateCode'] },
    { columns: ['channel'] },
    { columns: ['recipientId'] },
    { columns: ['status'] },
    { columns: ['sentAt'] },
    { columns: ['model', 'recordId'] },
  ]
}
