import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'maker_models',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class MakerModel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    tableName: { type: 'string', required: true, unique: true, length: 100 },
    className: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    // Full field definitions — same format as BaseModel.schema
    schema: { type: 'jsonb', required: true },

    // Model options: timestamps, softDelete, audit, multiTenant, acl, cache
    options: { type: 'jsonb' },

    // WorkflowDefinition: { field, states, transitions }
    workflow: { type: 'jsonb' },

    // Relation definitions: { relationName: { type, model, foreignKey } }
    relations: { type: 'jsonb' },

    // Default view configuration
    viewDefaults: { type: 'jsonb' },

    status: {
      type: 'enum',
      enumName: 'maker_model_status_enum',
      enum: ['draft', 'active', 'inactive', 'error'],
      default: 'draft',
    },

    // Which module/app this model belongs to
    appId: {
      type: 'uuid',
      reference: { table: 'modules', field: 'id', onDelete: 'SET NULL' },
    },

    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['tableName'] },
    { columns: ['status'] },
    { columns: ['appId'] },
  ]
}
