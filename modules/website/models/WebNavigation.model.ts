import { BaseModel, Model } from '@buildlish/core'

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
      selection: [['_self', 'Same Tab'], ['_blank', 'New Tab']],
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

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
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
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['navType'] },
    { columns: ['parent_id'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['sortOrder'] }
  ]

  // ── Business Methods ──

  /** Get the navigation tree for a project filtered by type (header/footer/sidebar) */
  static async getTreeByType(projectId: string, navType: 'header' | 'footer' | 'sidebar'): Promise<any[]> {
    const items = await this.findAll({
      where: { projectId, navType, isActive: true },
      orderBy: ['sortOrder']
    }) as any[]

    // Build tree from flat list
    const map = new Map<string, any>()
    const roots: any[] = []

    for (const item of items) {
      map.set(item.id, { ...item, children: [] })
    }

    for (const item of items) {
      const node = map.get(item.id)!
      if (item.parent_id && map.has(item.parent_id)) {
        map.get(item.parent_id)!.children.push(node)
      } else {
        roots.push(node)
      }
    }

    return roots
  }
}
