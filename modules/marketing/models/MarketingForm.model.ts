import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_forms',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingForm extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    type: {
      type: 'enum',
      enumName: 'marketing_form_type_enum',
      enum: ['inline', 'popup', 'embedded', 'landing_page', 'api'],
      default: 'inline',
      required: true
    },
    listIds: { type: 'jsonb' },
    fields: { type: 'jsonb' },
    submitLabel: { type: 'string', length: 100, default: 'Subscribe' },
    successMessage: { type: 'text' },
    redirectUrl: { type: 'text' },
    optinMode: {
      type: 'enum',
      enumName: 'marketing_form_optin_enum',
      enum: ['single', 'double'],
      default: 'single',
      required: true
    },
    requireCaptcha: { type: 'boolean', default: true },
    captchaProvider: {
      type: 'enum',
      enumName: 'marketing_form_captcha_enum',
      enum: ['none', 'recaptcha_v2', 'recaptcha_v3', 'hcaptcha', 'turnstile'],
      default: 'turnstile'
    },
    captchaSiteKey: { type: 'string', length: 255 },
    consentText: { type: 'text' },
    gdprEnabled: { type: 'boolean', default: false },
    honeypotField: { type: 'string', length: 50 },
    rateLimit: { type: 'integer', default: 10 },
    rateLimitWindow: { type: 'integer', default: 60 },
    publicSlug: { type: 'string', length: 100, unique: true },
    embedCode: { type: 'text' },
    customCss: { type: 'text' },
    customJs: { type: 'text' },
    theme: { type: 'jsonb' },
    submissionCount: { type: 'integer', default: 0 },
    viewCount: { type: 'integer', default: 0 },
    conversionRate: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    status: {
      type: 'enum',
      enumName: 'marketing_form_status_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      default: 'draft',
      required: true
    },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['publicSlug'] },
    { columns: ['status'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    submissions: { type: 'hasMany', model: 'MarketingFormSubmission', foreignKey: 'formId' },
  }

  static actions = {
    activate: {
      label: 'Activate',
      method: 'activate',
      multi: true,
    },
    pause: {
      label: 'Pause',
      method: 'pause',
      multi: true,
    },
    preview: {
      label: 'Preview',
      method: 'preview',
      multi: false,
    },
    copy_embed: {
      label: 'Copy Embed Code',
      method: 'copy_embed',
      multi: false,
    },
    duplicate: {
      label: 'Duplicate',
      method: 'duplicate',
      multi: false,
    },
  }

  static async activate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Forms activated' }
  }

  static async pause(ids: string[]): Promise<{ message: string }> {
    return { message: 'Forms paused' }
  }

  static async preview(ids: string[]): Promise<{ message: string }> {
    return { message: 'Preview opened' }
  }

  static async copy_embed(ids: string[]): Promise<{ message: string }> {
    return { message: 'Embed code copied' }
  }

  static async duplicate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Form duplicated' }
  }
}
