import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_consent_logs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingConsentLog extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    contactId: { type: 'uuid', ref: 'marketing_contacts', onDelete: 'SET NULL' },
    email: { type: 'string', length: 255, required: true },
    listId: { type: 'uuid', ref: 'marketing_lists', onDelete: 'SET NULL' },
    formId: { type: 'uuid', ref: 'marketing_forms', onDelete: 'SET NULL' },
    action: {
      type: 'enum',
      enumName: 'marketing_consent_action_enum',
      enum: ['opt_in', 'opt_in_confirmed', 'opt_out', 'preference_update', 'export_request', 'delete_request'],
      required: true
    },
    consentText: { type: 'text' },
    source: {
      type: 'enum',
      enumName: 'marketing_consent_source_enum',
      enum: ['form', 'admin', 'api', 'import', 'unsubscribe_link', 'preferences_page'],
      required: true
    },
    sourceRef: { type: 'string', length: 200 },
    ipAddress: { type: 'string', length: 45 },
    userAgent: { type: 'text' },
    proof: { type: 'jsonb' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['contactId'] },
    { columns: ['action'] },
    { columns: ['createdAt'] },
  ]

  static relations = {
    contact: { type: 'belongsTo', model: 'MarketingContact', foreignKey: 'contactId' },
    list: { type: 'belongsTo', model: 'MarketingList', foreignKey: 'listId' },
    form: { type: 'belongsTo', model: 'MarketingForm', foreignKey: 'formId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
