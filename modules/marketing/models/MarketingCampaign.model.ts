import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_campaigns',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingCampaign extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    type: {
      type: 'enum',
      enumName: 'marketing_campaign_type_enum',
      enum: ['email', 'sms', 'push', 'multichannel', 'automation'],
      default: 'email',
      required: true
    },
    status: {
      type: 'enum',
      enumName: 'marketing_campaign_status_enum',
      enum: ['draft', 'scheduled', 'sending', 'sent', 'paused', 'cancelled', 'error'],
      default: 'draft',
      required: true
    },
    templateId: { type: 'uuid', ref: 'marketing_templates' },
    scheduledAt: { type: 'timestamptz' },
    sentAt: { type: 'timestamptz' },
    completedAt: { type: 'timestamptz' },
    timezone: { type: 'string', length: 50 },
    fromName: { type: 'string', length: 200 },
    fromEmail: { type: 'email', length: 255 },
    replyTo: { type: 'email', length: 255 },
    subject: { type: 'string', length: 500 },
    preheader: { type: 'string', length: 500 },
    abTestEnabled: { type: 'boolean', default: false },
    abTestConfig: { type: 'jsonb' },
    abWinnerVariant: { type: 'string', length: 50 },
    abTestEndAt: { type: 'timestamptz' },
    utmSource: { type: 'string', length: 200 },
    utmMedium: { type: 'string', length: 200 },
    utmCampaign: { type: 'string', length: 200 },
    utmTerm: { type: 'string', length: 200 },
    utmContent: { type: 'string', length: 200 },
    totalRecipients: { type: 'integer', default: 0 },
    totalSent: { type: 'integer', default: 0 },
    totalDelivered: { type: 'integer', default: 0 },
    totalOpened: { type: 'integer', default: 0 },
    totalClicked: { type: 'integer', default: 0 },
    totalBounced: { type: 'integer', default: 0 },
    totalUnsubscribed: { type: 'integer', default: 0 },
    totalComplaints: { type: 'integer', default: 0 },
    totalConverted: { type: 'integer', default: 0 },
    revenue: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    tags: { type: 'jsonb' },
    settings: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static relations = {
    template: { type: 'belongsTo', model: 'MarketingTemplate', foreignKey: 'templateId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    audiences: { type: 'hasMany', model: 'MarketingCampaignAudience', foreignKey: 'campaignId' },
    recipients: { type: 'hasMany', model: 'MarketingRecipient', foreignKey: 'campaignId' },
    events: { type: 'hasMany', model: 'MarketingEvent', foreignKey: 'campaignId' },
    links: { type: 'hasMany', model: 'MarketingLink', foreignKey: 'campaignId' },
  }

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'draft', to: 'scheduled' },
      { from: 'scheduled', to: 'sending' },
      { from: 'sending', to: 'sent' },
      { from: 'sending', to: 'paused' },
      { from: 'sending', to: 'error' },
      { from: 'paused', to: 'sending' },
      { from: 'scheduled', to: 'cancelled' },
      { from: 'paused', to: 'cancelled' },
      { from: 'draft', to: 'cancelled' },
    ],
  }

  static actions = {
    schedule: {
      label: 'Schedule',
      method: 'schedule',
      multi: false,
    },
    send_now: {
      label: 'Send Now',
      method: 'send_now',
      confirm: 'Send this campaign immediately to all recipients?',
      multi: false,
    },
    pause: {
      label: 'Pause',
      method: 'pause',
      multi: false,
    },
    resume: {
      label: 'Resume',
      method: 'resume',
      multi: false,
    },
    cancel: {
      label: 'Cancel',
      method: 'cancel',
      confirm: 'Cancel this campaign? This cannot be undone.',
      multi: false,
    },
    duplicate: {
      label: 'Duplicate',
      method: 'duplicate',
      multi: false,
    },
  }

  static async schedule(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign scheduled' }
  }

  static async send_now(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign sending started' }
  }

  static async pause(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign paused' }
  }

  static async resume(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign resumed' }
  }

  static async cancel(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign cancelled' }
  }

  static async duplicate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Campaign duplicated' }
  }
}
