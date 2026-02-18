import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'apps',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class App extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },

    icon: { type: 'string', length: 50 },
    color: { type: 'string', length: 20 },
    sequence: { type: 'integer', default: 10 },
    category: { type: 'string', length: 50 },

    module: { type: 'string', required: true, length: 50 },

    status: {
      type: 'enum',
      enumName: 'app_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['module'] },
    { columns: ['sequence'] },
    { columns: ['status'] },
    { columns: ['category'] }
  ]
}
