import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'settings',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true
})
export class Setting extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    scope: {
      type: 'enum',
      enumName: 'setting_scope_enum',
      enum: ['system', 'company', 'branch', 'department', 'user'],
      required: true,
      default: 'system'
    },

    scopeId: { type: 'uuid' },

    module: { type: 'string', required: true, length: 50 },
    category: { type: 'string', required: true, length: 50 },
    key: { type: 'string', required: true, length: 100 },

    value: { type: 'jsonb', required: true },
    defaultValue: { type: 'jsonb' },

    type: {
      type: 'enum',
      enumName: 'setting_type_enum',
      enum: ['string', 'number', 'boolean', 'date', 'json', 'array'],
      required: true
    },

    validation: { type: 'jsonb' },
    options: { type: 'jsonb' },

    label: { type: 'string', length: 200 },
    description: { type: 'text' },
    help: { type: 'text' },

    isPublic: { type: 'boolean', default: false },
    isReadOnly: { type: 'boolean', default: false },
    isRequired: { type: 'boolean', default: false },
    isEncrypted: { type: 'boolean', default: false },

    sortOrder: { type: 'integer', default: 0 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['scope'] },
    { columns: ['scopeId'] },
    { columns: ['module'] },
    { columns: ['category'] },
    { columns: ['key'] },
    { columns: ['scope', 'scopeId', 'module', 'category', 'key'], unique: true }
  ]
}