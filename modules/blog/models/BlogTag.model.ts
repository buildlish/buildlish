import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'blog_tags',
  timestamps: true,
  softDelete: false,
  audit: true,
  acl: false,
  multiTenant: false
})
export class BlogTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 50 },
    slug: { type: 'slug', required: true, unique: true },
    color: { type: 'color', default: '#3b82f6' },
    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['isActive'] },
  ]
}
