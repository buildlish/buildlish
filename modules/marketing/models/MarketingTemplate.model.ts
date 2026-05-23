import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    channel: {
      type: 'enum',
      enumName: 'marketing_template_channel_enum',
      enum: ['email', 'sms', 'push', 'whatsapp'],
      default: 'email',
      required: true
    },
    subject: { type: 'string', length: 500 },
    preheader: { type: 'string', length: 500 },
    bodyHtml: { type: 'text' },
    bodyText: { type: 'text' },
    bodyJson: { type: 'jsonb' },
    smsBody: { type: 'text' },
    pushTitle: { type: 'string', length: 200 },
    pushBody: { type: 'string', length: 500 },
    pushImage: { type: 'text' },
    pushAction: { type: 'string', length: 500 },
    fromName: { type: 'string', length: 200 },
    fromEmail: { type: 'email', length: 255 },
    replyTo: { type: 'email', length: 255 },
    category: { type: 'string', length: 100 },
    tags: { type: 'jsonb' },
    thumbnail: { type: 'text' },
    variables: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'marketing_template_status_enum',
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
      required: true
    },
    // Optional — null = platform-default template shared across all
    // companies under this tenant. Companies can override by creating
    // their own copy with a companyId set.
    companyId: { type: 'uuid', ref: 'companies' },
    metadata: { type: 'jsonb' },
  }

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    duplicate: {
      label: 'Duplicate',
      method: 'duplicate',
      multi: false,
    },
    preview: {
      label: 'Preview',
      method: 'preview',
      multi: false,
    },
    send_test: {
      label: 'Send Test',
      method: 'send_test',
      confirm: 'Send a test message using this template?',
      multi: false,
    },
  }

  static async duplicate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Template duplicated' }
  }

  static async preview(ids: string[]): Promise<{ message: string }> {
    return { message: 'Preview generated' }
  }

  static async send_test(ids: string[]): Promise<{ message: string }> {
    return { message: 'Test message sent' }
  }
}
