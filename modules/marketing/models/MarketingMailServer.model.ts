import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_mail_servers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingMailServer extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    provider: {
      type: 'enum',
      enumName: 'marketing_mail_server_provider_enum',
      enum: ['smtp', 'sendgrid', 'mailgun', 'ses', 'postmark', 'sparkpost', 'mailjet', 'resend', 'brevo', 'zeptomail', 'custom'],
      default: 'smtp',
      required: true
    },
    host: { type: 'string', length: 255 },
    port: { type: 'integer', default: 587 },
    encryption: {
      type: 'enum',
      enumName: 'marketing_mail_server_encryption_enum',
      enum: ['none', 'starttls', 'tls', 'ssl'],
      default: 'starttls'
    },
    username: { type: 'string', length: 255 },
    password: { type: 'text' },
    apiKey: { type: 'text' },
    apiSecret: { type: 'text' },
    region: { type: 'string', length: 50 },
    fromName: { type: 'string', length: 200 },
    fromEmail: { type: 'email', length: 255 },
    replyTo: { type: 'email', length: 255 },
    sendRatePerSecond: { type: 'integer', default: 10 },
    sendRatePerHour: { type: 'integer', default: 1000 },
    sendRatePerDay: { type: 'integer', default: 50000 },
    dailySent: { type: 'integer', default: 0 },
    dailyReset: { type: 'date' },
    trackOpens: { type: 'boolean', default: true },
    trackClicks: { type: 'boolean', default: true },
    bounceWebhookUrl: { type: 'text' },
    bounceWebhookSecret: { type: 'string', length: 255 },
    dkimDomain: { type: 'string', length: 255 },
    dkimSelector: { type: 'string', length: 100 },
    dkimPrivateKey: { type: 'text' },
    isDefault: { type: 'boolean', default: false },
    isVerified: { type: 'boolean', default: false },
    verifiedAt: { type: 'timestamptz' },
    lastTestedAt: { type: 'timestamptz' },
    lastTestResult: { type: 'string', length: 50 },
    status: {
      type: 'enum',
      enumName: 'marketing_mail_server_status_enum',
      enum: ['active', 'paused', 'error', 'archived'],
      default: 'active',
      required: true
    },
    priority: { type: 'integer', default: 100 },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['companyId', 'status'] },
    { columns: ['isDefault'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    test_connection: {
      label: 'Test Connection',
      method: 'test_connection',
      multi: false,
    },
    verify_dkim: {
      label: 'Verify DKIM',
      method: 'verify_dkim',
      multi: false,
    },
    set_default: {
      label: 'Set as Default',
      method: 'set_default',
      multi: false,
    },
    send_test_email: {
      label: 'Send Test Email',
      method: 'send_test_email',
      multi: false,
    },
  }

  static async test_connection(ids: string[]): Promise<{ message: string }> {
    return { message: 'Connection test queued' }
  }

  static async verify_dkim(ids: string[]): Promise<{ message: string }> {
    return { message: 'DKIM verification queued' }
  }

  static async set_default(ids: string[]): Promise<{ message: string }> {
    return { message: 'Default mail server updated' }
  }

  static async send_test_email(ids: string[]): Promise<{ message: string }> {
    return { message: 'Test email sent' }
  }
}
