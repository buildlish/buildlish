import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'maker_fields',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class MakerField extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Target model's table name (e.g., "companies", "crm_leads")
    tableName: { type: 'string', required: true, length: 100 },

    // Field name — x_prefixed for existing models (e.g., "x_custom_rating")
    fieldName: { type: 'string', required: true, length: 100 },

    // Display label
    label: { type: 'string', required: true, length: 200 },

    // Field type (string, integer, decimal, enum, relation, etc.)
    fieldType: { type: 'string', required: true, length: 50 },

    // Full FieldDefinition from core types
    definition: { type: 'jsonb', required: true },

    // View IDs where this field was added
    addedToViews: { type: 'jsonb' },

    // For relation fields: the target table
    relationTable: { type: 'string', length: 100 },

    status: {
      type: 'enum',
      enumName: 'maker_field_status_enum',
      enum: ['active', 'inactive', 'pending_delete'],
      default: 'active',
    },

    // The customization that created this field
    customizationId: {
      type: 'uuid',
      reference: { table: 'maker_customizations', field: 'id', onDelete: 'SET NULL' },
    },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['tableName', 'fieldName'], unique: true },
    { columns: ['tableName'] },
    { columns: ['status'] },
  ]
}
