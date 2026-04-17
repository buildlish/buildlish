import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'web_forms',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebForm extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 100 },
    description: { type: 'text' },

    // Model integration — target any ERP model
    targetModel: { type: 'string', length: 100 },
    autoFields: { type: 'boolean', default: false },
    fieldMapping: { type: 'jsonb' },
    visibleFields: { type: 'jsonb' },
    hiddenDefaults: { type: 'jsonb' },

    // Custom field definitions (used when autoFields is false)
    fields: { type: 'jsonb' },

    submitAction: {
      type: 'enum',
      enumName: 'web_form_submit_action_enum',
      enum: ['email', 'store', 'webhook', 'model'],
      default: 'store'
    },

    submitConfig: { type: 'jsonb' },
    successMessage: { type: 'string', default: 'Thank you for your submission!' },
    successRedirect: { type: 'string' },
    buttonText: { type: 'string', default: 'Submit' },
    isActive: { type: 'boolean', default: true },
    requireAuth: { type: 'boolean', default: false },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'SET NULL' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    submissions: { type: 'hasMany', model: 'WebFormSubmission', foreignKey: 'formId' }
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['targetModel'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['isActive'] }
  ]
}
