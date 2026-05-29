import { BaseModel, Model } from '@buildlish/core'

/**
 * Attribute category — groups related attributes for UI organisation.
 *   "Appearance" → Color, Finish, Pattern
 *   "Dimensions" → Length, Width, Height, Weight
 *   "Engine"     → Displacement, Fuel Type, Transmission
 *
 * Categories are global (shared across product categories) so attributes
 * can be reused — `Color` works for cars AND t-shirts.
 */
@Model({
  tableName: 'ops_attribute_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class AttributeCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },
    icon: { type: 'string', length: 100 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
  ]
}
