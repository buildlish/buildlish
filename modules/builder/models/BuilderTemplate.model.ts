import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'builder_templates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false
})
export class BuilderTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 100 },

    type: {
      type: 'enum',
      enumName: 'builder_template_type_enum',
      enum: ['system', 'model', 'view', 'menu', 'manifest', 'custom'],
      required: true
    },

    prompt: { type: 'text', required: true },

    // Variables this template expects
    variables: { type: 'jsonb' },

    // What context to inject automatically
    contextRules: { type: 'jsonb' },

    isSystem: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['type'] },
  ]
}
