import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'web_navigations',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebNavigation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 100 },
    label: { type: 'string', required: true, length: 100 },
    url: { type: 'string' },

    target: {
      type: 'enum',
      enumName: 'web_nav_target_enum',
      enum: ['_self', '_blank'],
      default: '_self'
    },

    navType: {
      type: 'enum',
      enumName: 'web_nav_type_enum',
      enum: ['header', 'footer', 'sidebar'],
      default: 'header'
    },

    parent_id: {
      type: 'uuid',
      reference: { table: 'web_navigations', field: 'id', onDelete: 'SET NULL' }
    },

    sortOrder: { type: 'integer', default: 0 },
    icon: { type: 'string', length: 50 },
    isActive: { type: 'boolean', default: true },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    parent: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'parent_id' },
    children: { type: 'hasMany', model: 'WebNavigation', foreignKey: 'parent_id' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['navType'] },
    { columns: ['parent_id'] },
    { columns: ['companyId'] },
    { columns: ['sortOrder'] }
  ]
}
