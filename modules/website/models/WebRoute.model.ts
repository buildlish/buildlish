import { BaseModel, Model } from '@buildlish/core'

/**
 * WebRoute — an editable route definition. Routes give the project arbitrary
 * URL patterns, including dynamic segments (`/products/[slug]`) and catch-all
 * (`/docs/[...path]`), without writing Next.js files by hand.
 *
 * The site app's catch-all route resolver walks WebRoute records ordered by
 * `specificity` (higher = checked first) and picks the first match.
 */
@Model({
  tableName: 'web_routes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebRoute extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    // URL pattern. Examples: '/', '/about', '/products/[slug]', '/docs/[...path]'
    path: { type: 'string', required: true, length: 500 },

    method: {
      type: 'enum',
      enumName: 'web_route_method_enum',
      enum: ['GET', 'POST', 'ANY'],
      default: 'GET'
    },

    routeType: {
      type: 'enum',
      enumName: 'web_route_type_enum',
      enum: ['page', 'collection', 'api', 'redirect', 'rewrite'],
      default: 'page'
    },

    // For routeType=page → the target page
    pageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'CASCADE' }
    },

    // For routeType=collection → the model whose records this route templates
    collectionModel: { type: 'string', length: 100 },
    collectionSlugField: { type: 'string', length: 80 },
    collectionFilter: { type: 'jsonb' },

    // For routeType=redirect / rewrite
    target: { type: 'string', length: 500 },
    statusCode: { type: 'integer' },

    layoutId: {
      type: 'uuid',
      reference: { table: 'web_layouts', field: 'id', onDelete: 'SET NULL' }
    },

    // Higher = checked first (literal paths > dynamic > catch-all)
    specificity: { type: 'integer', default: 0 },

    // Optional middleware reference (Phase 3+) — array of WebAutomation codes
    middleware: { type: 'jsonb' },

    // Cache strategy: 'static' | 'isr' | 'dynamic'
    caching: { type: 'string', length: 20, default: 'isr' },
    cacheTtl: { type: 'integer' },

    isActive: { type: 'boolean', default: true },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    page: { type: 'belongsTo', model: 'WebPage', foreignKey: 'pageId' },
    layout: { type: 'belongsTo', model: 'WebLayout', foreignKey: 'layoutId' },
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['path'] },
    { columns: ['routeType'] },
    { columns: ['isActive'] },
    { columns: ['projectId', 'path', 'method'], unique: true }
  ]
}
