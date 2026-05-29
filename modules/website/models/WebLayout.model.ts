import { BaseModel, Model } from '@buildlish/core'

/**
 * WebLayout — a shared layout wrapper (Next.js-style nested layout).
 *
 * Layouts own their own WebNode tree (rooted at `rootNodeId`) and the
 * page renders into a `<slot name="children" />` inside that tree. Pages
 * and routes both reference a layout via `layoutId`.
 */
@Model({
  tableName: 'web_layouts',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebLayout extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 160 },
    code: { type: 'string', required: true, length: 80 },
    description: { type: 'text' },

    // Loose uuid → web_nodes (the layout's root node). Loose to avoid an FK cycle.
    rootNodeId: { type: 'uuid' },

    // Optional parent layout for nested layouts (Next.js-style)
    parentLayoutId: {
      type: 'uuid',
      reference: { table: 'web_layouts', field: 'id', onDelete: 'SET NULL' }
    },

    isDefault: { type: 'boolean', default: false },
    isSystem: { type: 'boolean', default: false },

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
      enumName: 'web_layout_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    parentLayout: { type: 'belongsTo', model: 'WebLayout', foreignKey: 'parentLayoutId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['projectId'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
