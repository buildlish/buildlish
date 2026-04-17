import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'module_data',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
})
export class ModuleData extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Which module installed this record
    module: { type: 'string', required: true, length: 50 },

    // Target model table name (e.g. 'crm_stages')
    model: { type: 'string', required: true, length: 100 },

    // Full external ID: 'crm.stage_new'
    name: { type: 'string', required: true, unique: true, length: 200 },

    // The actual record UUID in the target table
    res_id: { type: 'uuid', required: true },

    // When true, record won't be updated on module reload
    noupdate: { type: 'boolean', default: false },

    // 'data' or 'demo' — allows selective demo data cleanup
    data_type: {
      type: 'enum',
      enumName: 'module_data_type_enum',
      enum: ['data', 'demo'],
      default: 'data',
    },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['module'] },
    { columns: ['model', 'res_id'] },
    { columns: ['data_type'] },
  ]
}
