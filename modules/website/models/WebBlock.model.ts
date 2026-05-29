import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'web_blocks',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebBlock extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 100 },

    blockType: {
      type: 'enum',
      enumName: 'web_block_type_enum',
      enum: ['hero', 'features', 'pricing', 'cta', 'gallery', 'testimonials', 'contact', 'header', 'footer', 'text', 'html', 'form', 'stats', 'team', 'faq', 'video'],
      default: 'text'
    },

    category: { type: 'string', length: 50 },
    description: { type: 'text' },
    defaultProps: { type: 'jsonb' },
    schema: { type: 'jsonb' },
    thumbnail: { type: 'string' },

    // Node-tree template — a snapshot subtree cloned into a page when this block
    // is inserted via the Studio. When null the block renders via the legacy
    // BlockRenderer keyed by `blockType`.
    templateNodes: { type: 'jsonb' },

    isSystem: { type: 'boolean', default: false },

    status: {
      type: 'enum',
      enumName: 'web_block_status_enum',
      enum: ['active', 'inactive'],
      default: 'active'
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
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['blockType'] },
    { columns: ['category'] },
    { columns: ['status'] },
    { columns: ['companyId'] }
  ]
}
