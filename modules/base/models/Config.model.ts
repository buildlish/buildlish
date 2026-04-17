import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'configs',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class Config extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    key: { type: 'string', required: true, length: 100, unique: true },
    label: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Categorization
    module: { type: 'string', required: true, length: 50, default: 'base' },
    category: { type: 'string', required: true, length: 50 },
    subcategory: { type: 'string', length: 50 },

    // Value
    value: { type: 'jsonb', required: true },
    defaultValue: { type: 'jsonb' },
    valueType: {
      type: 'enum',
      enumName: 'config_value_type_enum',
      enum: ['string', 'number', 'boolean', 'json', 'text', 'url', 'email', 'color', 'selection'],
      required: true,
      default: 'string'
    },

    // For selection type
    options: { type: 'jsonb' },

    // Validation
    validation: { type: 'jsonb' },

    // UI hints
    icon: { type: 'string', length: 50 },
    help: { type: 'text' },
    placeholder: { type: 'string', length: 200 },

    // Flags
    isSystem: { type: 'boolean', default: false },
    isReadOnly: { type: 'boolean', default: false },
    isRequired: { type: 'boolean', default: false },
    isVisible: { type: 'boolean', default: true },

    // Ordering
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['key'], unique: true },
    { columns: ['module'] },
    { columns: ['category'] },
    { columns: ['module', 'category'] },
    { columns: ['isSystem'] }
  ]
}
