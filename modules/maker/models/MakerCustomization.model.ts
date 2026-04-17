import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'maker_customizations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class MakerCustomization extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What was customized
    targetType: {
      type: 'enum',
      enumName: 'maker_target_type_enum',
      enum: ['model', 'view', 'field', 'menu', 'workflow', 'automation', 'dashboard', 'component'],
      required: true,
    },

    // Unique reference (e.g., view ID "company.form", table name, menu ID)
    targetRef: { type: 'string', required: true, length: 200 },

    // Model name for view/field customizations
    model: { type: 'string', length: 100 },

    // View type for view customizations
    viewType: { type: 'string', length: 20 },

    // ViewOperation[] for views, or general change description
    operations: { type: 'jsonb' },

    // Snapshot before this change (for undo/rollback)
    previousState: { type: 'jsonb' },

    // Human-readable description
    description: { type: 'text' },

    status: {
      type: 'enum',
      enumName: 'maker_customization_status_enum',
      enum: ['active', 'reverted', 'superseded'],
      default: 'active',
    },

    sequence: { type: 'integer', default: 100 },
    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['targetType', 'targetRef'] },
    { columns: ['model'] },
    { columns: ['status'] },
  ]
}
