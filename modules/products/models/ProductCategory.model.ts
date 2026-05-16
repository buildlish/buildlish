import { BaseModel, Model } from '@buildlish/core'

/**
 * ProductCategory — hierarchical taxonomy for products.
 */
@Model({
  tableName: 'product_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name:        { type: 'string', required: true, length: 120 },
    code:        { type: 'string', unique: true, length: 60 },
    description: { type: 'text' },
    parentId:    { type: 'uuid',
                   reference: { table: 'product_categories', field: 'id', onDelete: 'SET NULL' } },

    color: { type: 'color' },
    icon:  { type: 'string', length: 60 },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }
}
