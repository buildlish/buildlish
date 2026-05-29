import { BaseModel, Model } from '@buildlish/core'

/**
 * WebClass — a reusable named style class (Webflow combo class / utility class).
 *
 * Referenced from WebNode.classes by `name`. Stores per-breakpoint, per-state styles
 * and may inherit from a parent class (Webflow's combo class chain).
 */
@Model({
  tableName: 'web_classes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebClass extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 120 },
    description: { type: 'text' },

    // { [breakpoint]: { [state]: { [cssProp]: value | { token: 'code' } } } }
    styles: { type: 'jsonb' },

    // Inherits from another WebClass (combo class chain)
    parentClassId: {
      type: 'uuid',
      reference: { table: 'web_classes', field: 'id', onDelete: 'SET NULL' }
    },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_class_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    isSystem: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    parentClass: { type: 'belongsTo', model: 'WebClass', foreignKey: 'parentClassId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['name'] },
    { columns: ['projectId'] },
    { columns: ['parentClassId'] },
    { columns: ['projectId', 'name'], unique: true }
  ]
}
