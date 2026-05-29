import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_contacts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingContact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    email: { type: 'email', required: true, length: 255 },
    phone: { type: 'string', length: 50 },
    firstName: { type: 'string', length: 100 },
    lastName: { type: 'string', length: 100 },
    displayName: { type: 'string', length: 200 },
    title: { type: 'string', length: 100 },
    companyName: { type: 'string', length: 200 },
    language: { type: 'string', length: 10, default: 'en' },
    timezone: { type: 'string', length: 50 },
    country: { type: 'string', length: 2 },
    city: { type: 'string', length: 100 },
    status: {
      type: 'enum',
      enumName: 'marketing_contact_status_enum',
      enum: ['active', 'unsubscribed', 'bounced', 'complained', 'blacklisted'],
      default: 'active',
      required: true
    },
    source: {
      type: 'enum',
      enumName: 'marketing_contact_source_enum',
      enum: ['manual', 'import', 'form', 'api', 'integration'],
      default: 'manual',
      required: true
    },
    sourceRef: { type: 'string', length: 200 },
    tags: { type: 'jsonb' },
    attributes: { type: 'jsonb' },
    optInIp: { type: 'string', length: 45 },
    optInAt: { type: 'timestamptz' },
    optOutAt: { type: 'timestamptz' },
    lastOpenedAt: { type: 'timestamptz' },
    lastClickedAt: { type: 'timestamptz' },
    totalCampaigns: { type: 'integer', default: 0 },
    totalOpens: { type: 'integer', default: 0 },
    totalClicks: { type: 'integer', default: 0 },
    totalBounces: { type: 'integer', default: 0 },
    rfmScore: { type: 'integer', default: 0 },
    contactModel: { type: 'string', length: 100 },
    contactId: { type: 'uuid' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['status'] },
    { columns: ['companyId', 'email'], unique: true },
    { columns: ['contactModel', 'contactId'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    subscriptions: { type: 'hasMany', model: 'MarketingListContact', foreignKey: 'contactId' },
  }

  static actions = {
    add_to_list: {
      label: 'Add to List',
      method: 'add_to_list',
      multi: true,
    },
    unsubscribe_all: {
      label: 'Unsubscribe from All',
      method: 'unsubscribe_all',
      confirm: 'Unsubscribe these contacts from every list?',
      multi: true,
    },
    blacklist: {
      label: 'Blacklist',
      method: 'blacklist',
      confirm: 'Add these contacts to the global blacklist?',
      multi: true,
    },
    send_test: {
      label: 'Send Test Email',
      method: 'send_test',
      multi: false,
    },
  }

  static async add_to_list(ids: string[]): Promise<{ message: string }> {
    return { message: 'Contacts added to list' }
  }

  static async unsubscribe_all(ids: string[]): Promise<{ message: string }> {
    return { message: 'Contacts unsubscribed from all lists' }
  }

  static async blacklist(ids: string[]): Promise<{ message: string }> {
    return { message: 'Contacts blacklisted' }
  }

  static async send_test(ids: string[]): Promise<{ message: string }> {
    return { message: 'Test email queued' }
  }
}
