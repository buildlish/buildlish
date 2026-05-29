import { BaseModel, Model } from '@buildlish/core'

/**
 * WebDataSource — a saved query against an ERP model.
 *
 * Collection pages and binding expressions reference a WebDataSource by id;
 * the resolver materializes the query at render time. This is what lets a
 * single design power thousands of pages (Webflow CMS / Shopify product
 * template / Framer CMS).
 */
@Model({
  tableName: 'web_data_sources',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebDataSource extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    sourceType: {
      type: 'enum',
      enumName: 'web_data_source_type_enum',
      enum: ['model', 'rest', 'graphql', 'static', 'function'],
      default: 'model'
    },

    // For sourceType='model': the ERP model table name (e.g. 'products')
    modelName: { type: 'string', length: 100 },

    // For sourceType='rest' / 'graphql': the endpoint URL
    endpoint: { type: 'string', length: 1000 },

    // Query payload — domain filters for model, body for rest/graphql
    query: { type: 'jsonb' },

    // Projection — which fields to surface in bindings
    select: { type: 'jsonb' },

    // Ordering, pagination, limit
    orderBy: { type: 'jsonb' },
    limit: { type: 'integer' },

    // Variables exposed to bindings (e.g. { slug: 'route.params.slug' })
    variables: { type: 'jsonb' },

    // Cache TTL in seconds (0 = always fresh)
    cacheTtl: { type: 'integer', default: 60 },

    accessLevel: {
      type: 'enum',
      enumName: 'web_data_source_access_enum',
      enum: ['public', 'authenticated', 'admin'],
      default: 'public'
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
      enumName: 'web_data_source_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['projectId'] },
    { columns: ['sourceType'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
