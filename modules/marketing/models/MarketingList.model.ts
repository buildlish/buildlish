import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_lists',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingList extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    type: {
      type: 'enum',
      enumName: 'marketing_list_type_enum',
      enum: ['public', 'private'],
      default: 'private',
      required: true
    },
    optinMode: {
      type: 'enum',
      enumName: 'marketing_list_optin_enum',
      enum: ['single', 'double'],
      default: 'single',
      required: true
    },
    fromName: { type: 'string', length: 200 },
    fromEmail: { type: 'email', length: 255 },
    replyTo: { type: 'email', length: 255 },
    welcomeTemplateId: { type: 'uuid', ref: 'marketing_templates', onDelete: 'SET NULL' },
    confirmationTemplateId: { type: 'uuid', ref: 'marketing_templates', onDelete: 'SET NULL' },
    goodbyeTemplateId: { type: 'uuid', ref: 'marketing_templates', onDelete: 'SET NULL' },
    subscriberCount: { type: 'integer', default: 0 },
    activeCount: { type: 'integer', default: 0 },
    pendingCount: { type: 'integer', default: 0 },
    unsubscribedCount: { type: 'integer', default: 0 },
    bouncedCount: { type: 'integer', default: 0 },
    lastSentAt: { type: 'timestamptz' },
    tags: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'marketing_list_status_enum',
      enum: ['active', 'archived'],
      default: 'active',
      required: true
    },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['status'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    welcomeTemplate: { type: 'belongsTo', model: 'MarketingTemplate', foreignKey: 'welcomeTemplateId' },
    confirmationTemplate: { type: 'belongsTo', model: 'MarketingTemplate', foreignKey: 'confirmationTemplateId' },
    goodbyeTemplate: { type: 'belongsTo', model: 'MarketingTemplate', foreignKey: 'goodbyeTemplateId' },
    contacts: { type: 'hasMany', model: 'MarketingListContact', foreignKey: 'listId' },
  }

  static actions = {
    refresh_counts: {
      label: 'Refresh Counts',
      method: 'refresh_counts',
      multi: true,
    },
    import_contacts: {
      label: 'Import Contacts',
      method: 'import_contacts',
      multi: false,
    },
    archive: {
      label: 'Archive',
      method: 'archive',
      confirm: 'Archive this list? Subscribers will be preserved but the list will be hidden.',
      multi: true,
    },
  }

  static async refresh_counts(ids: string[]): Promise<{ message: string }> {
    return { message: 'List counts refreshed' }
  }

  static async import_contacts(ids: string[]): Promise<{ message: string }> {
    return { message: 'Import started' }
  }

  static async archive(ids: string[]): Promise<{ message: string }> {
    return { message: 'List archived' }
  }
}
