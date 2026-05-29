import { BaseModel, Model, ModelRegistry } from '@buildlish/core'

@Model({
  tableName: 'web_pages',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: false
})
export class WebPage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    slug: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    keywords: { type: 'string', length: 500 },
    ogImage: { type: 'string' },

    pageType: {
      type: 'enum',
      enumName: 'web_page_type_enum',
      enum: ['landing', 'about', 'contact', 'blog', 'product', 'custom'],
      default: 'custom'
    },

    status: {
      type: 'enum',
      enumName: 'web_page_status_enum',
      enum: ['draft', 'published', 'archived'],
      default: 'draft'
    },

    // Legacy block-list content. New pages use `rootNodeId` instead; the renderer
    // falls back to this only when rootNodeId is null.
    content: { type: 'jsonb' },

    // Root WebNode for the page's document tree. Loose uuid to avoid a circular
    // FK chain with WebNode.pageId; integrity enforced in app code.
    rootNodeId: { type: 'uuid' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    headerNavId: {
      type: 'uuid',
      reference: { table: 'web_navigations', field: 'id', onDelete: 'SET NULL' }
    },
    footerNavId: {
      type: 'uuid',
      reference: { table: 'web_navigations', field: 'id', onDelete: 'SET NULL' }
    },
    themeId: {
      type: 'uuid',
      reference: { table: 'web_themes', field: 'id', onDelete: 'SET NULL' }
    },
    layoutId: {
      type: 'uuid',
      reference: { table: 'web_layouts', field: 'id', onDelete: 'SET NULL' }
    },
    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    publishedAt: { type: 'timestamptz' },
    sortOrder: { type: 'integer', default: 0 },
    isHomepage: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    theme: { type: 'belongsTo', model: 'WebTheme', foreignKey: 'themeId' },
    layout: { type: 'belongsTo', model: 'WebLayout', foreignKey: 'layoutId' },
    headerNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'headerNavId' },
    footerNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'footerNavId' }
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['status'] },
    { columns: ['projectId'] },
    { columns: ['companyId'] },
    { columns: ['pageType'] },
    { columns: ['isHomepage'] },
    { columns: ['projectId', 'slug'], unique: true }
  ]

  // ── Business Methods ──

  /** Find a published page by slug within a project */
  static async findBySlug(projectId: string, slug: string): Promise<any | null> {
    const pages = await this.findAll({
      where: { projectId, slug, status: 'published' },
      limit: 1
    })
    return pages[0] || null
  }

  /** Publish a page — set status to published and publishedAt to now */
  static async publish(id: string): Promise<any> {
    return this.update(id, {
      status: 'published',
      publishedAt: new Date().toISOString()
    })
  }

  /** Unpublish a page — revert to draft */
  static async unpublish(id: string): Promise<any> {
    return this.update(id, { status: 'draft' })
  }
}
