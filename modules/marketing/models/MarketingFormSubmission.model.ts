import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_form_submissions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingFormSubmission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    formId: { type: 'uuid', ref: 'marketing_forms', required: true, onDelete: 'CASCADE' },
    contactId: { type: 'uuid', ref: 'marketing_contacts', onDelete: 'SET NULL' },
    email: { type: 'string', length: 255 },
    data: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'marketing_form_submission_status_enum',
      enum: ['pending', 'confirmed', 'subscribed', 'rejected', 'spam'],
      default: 'pending',
      required: true
    },
    rejectionReason: { type: 'text' },
    ipAddress: { type: 'string', length: 45 },
    userAgent: { type: 'text' },
    referrer: { type: 'text' },
    country: { type: 'string', length: 2 },
    city: { type: 'string', length: 100 },
    confirmationToken: { type: 'string', length: 64 },
    confirmedAt: { type: 'timestamptz' },
    utmSource: { type: 'string', length: 200 },
    utmMedium: { type: 'string', length: 200 },
    utmCampaign: { type: 'string', length: 200 },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['formId'] },
    { columns: ['email'] },
    { columns: ['status'] },
    { columns: ['confirmationToken'] },
    { columns: ['createdAt'] },
  ]

  static relations = {
    form: { type: 'belongsTo', model: 'MarketingForm', foreignKey: 'formId' },
    contact: { type: 'belongsTo', model: 'MarketingContact', foreignKey: 'contactId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
