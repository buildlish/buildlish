import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'blog_categories',
  timestamps: true,
  softDelete: false,
  audit: true,
  acl: false,
  multiTenant: false
})
export class BlogCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    slug: { type: 'slug', required: true, unique: true },
    description: { type: 'text' },
    color: { type: 'color', default: '#6b7280' },
    icon: { type: 'string', length: 50 },
    isActive: { type: 'boolean', default: true },
    sortOrder: { type: 'integer', default: 0 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['isActive'] },
    { columns: ['sortOrder'] },
  ]
}
