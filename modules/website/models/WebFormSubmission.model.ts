import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'web_form_submissions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebFormSubmission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    formId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_forms', field: 'id', onDelete: 'CASCADE' }
    },

    data: { type: 'jsonb', required: true },

    status: {
      type: 'enum',
      enumName: 'web_form_submission_status_enum',
      enum: ['new', 'read', 'processed', 'archived'],
      default: 'new'
    },

    ipAddress: { type: 'string', length: 45 },
    userAgent: { type: 'text' },
    referrer: { type: 'string' },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    form: { type: 'belongsTo', model: 'WebForm', foreignKey: 'formId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['formId'] },
    { columns: ['status'] },
    { columns: ['companyId'] },
    { columns: ['createdAt'] }
  ]
}
