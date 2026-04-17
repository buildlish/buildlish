import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_unsubscribes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingUnsubscribe extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    email: { type: 'string', length: 255, required: true },
    contactModel: { type: 'string', length: 100 },
    contactId: { type: 'uuid' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    reason: { type: 'text' },
    channel: {
      type: 'enum',
      enumName: 'marketing_unsubscribe_channel_enum',
      enum: ['email', 'sms', 'push', 'all'],
      default: 'email',
      required: true
    },
    ipAddress: { type: 'string', length: 45 },
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['contactId'] },
    { columns: ['campaignId'] },
  ]
}
