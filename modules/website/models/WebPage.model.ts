import { BaseModel, Model } from '@tedred/core'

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

    content: { type: 'jsonb' },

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
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    theme: { type: 'belongsTo', model: 'WebTheme', foreignKey: 'themeId' },
    headerNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'headerNavId' },
    footerNav: { type: 'belongsTo', model: 'WebNavigation', foreignKey: 'footerNavId' }
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['status'] },
    { columns: ['companyId'] },
    { columns: ['pageType'] },
    { columns: ['isHomepage'] },
    { columns: ['companyId', 'slug'], unique: true }
  ]
}
