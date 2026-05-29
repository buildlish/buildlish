import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_list_contacts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingListContact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    listId: { type: 'uuid', ref: 'marketing_lists', required: true, onDelete: 'CASCADE' },
    contactId: { type: 'uuid', ref: 'marketing_contacts', required: true, onDelete: 'CASCADE' },
    status: {
      type: 'enum',
      enumName: 'marketing_list_contact_status_enum',
      enum: ['pending', 'confirmed', 'unsubscribed', 'bounced', 'complained'],
      default: 'pending',
      required: true
    },
    subscribedAt: { type: 'timestamptz' },
    confirmedAt: { type: 'timestamptz' },
    unsubscribedAt: { type: 'timestamptz' },
    unsubscribeReason: { type: 'text' },
    confirmationToken: { type: 'string', length: 64 },
    confirmationSentAt: { type: 'timestamptz' },
    optInIp: { type: 'string', length: 45 },
    optOutIp: { type: 'string', length: 45 },
    source: {
      type: 'enum',
      enumName: 'marketing_list_contact_source_enum',
      enum: ['manual', 'import', 'form', 'api', 'integration', 'campaign'],
      default: 'manual',
      required: true
    },
    sourceRef: { type: 'string', length: 200 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['listId', 'contactId'], unique: true },
    { columns: ['listId', 'status'] },
    { columns: ['contactId', 'status'] },
    { columns: ['confirmationToken'] },
  ]

  static relations = {
    list: { type: 'belongsTo', model: 'MarketingList', foreignKey: 'listId' },
    contact: { type: 'belongsTo', model: 'MarketingContact', foreignKey: 'contactId' },
  }

  static actions = {
    confirm: {
      label: 'Confirm Subscription',
      method: 'confirm',
      multi: true,
    },
    unsubscribe: {
      label: 'Unsubscribe',
      method: 'unsubscribe',
      confirm: 'Unsubscribe these contacts from this list?',
      multi: true,
    },
    resend_confirmation: {
      label: 'Resend Confirmation',
      method: 'resend_confirmation',
      multi: true,
    },
  }

  static async confirm(ids: string[]): Promise<{ message: string }> {
    return { message: 'Subscriptions confirmed' }
  }

  static async unsubscribe(ids: string[]): Promise<{ message: string }> {
    return { message: 'Unsubscribed' }
  }

  static async resend_confirmation(ids: string[]): Promise<{ message: string }> {
    return { message: 'Confirmation email resent' }
  }
}
