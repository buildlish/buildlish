import { BaseModel, Model } from '@buildlish/core'

/**
 * Dataset — a reusable query specification over any registered model.
 *
 *   {
 *     model: 'ops_sales_orders',
 *     selectFields: ['utmCampaign', 'totalAmount'],
 *     aggregates: [{ field: 'totalAmount', op: 'sum', as: 'revenue' }],
 *     groupBy: ['utmCampaign'],
 *     filters: [['state','=','confirmed'], ['orderDate','>=','{{periodStart}}']],
 *     orderBy: [['revenue','desc']],
 *     rowLimit: 50
 *   }
 *
 * Filters support template vars (`{{periodStart}}`, `{{partnerId}}`,
 * `{{currentUser}}`) bound at runtime from the dashboard's filter widgets.
 * Tiles reference datasets, so the same query can power multiple tiles.
 */
@Model({
  tableName: 'rep_datasets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Dataset extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    // Target model (table name) — any model in ModelRegistry
    model: { type: 'string', required: true, length: 100 },

    // Spec
    selectFields: { type: 'jsonb' },                 // ['field1','field2'] — renamed from `select` (SQL reserved word)
    aggregates: { type: 'jsonb' },                   // [{field, op:'sum|avg|min|max|count|count_distinct', as}]
    groupBy: { type: 'jsonb' },
    filters: { type: 'jsonb' },                      // Domain expression (supports {{var}} placeholders)
    orderBy: { type: 'jsonb' },
    rowLimit: { type: 'integer' },                   // renamed from `limit` (SQL reserved word)

    // Realtime
    refreshMode: {
      type: 'enum',
      enumName: 'rep_refresh_mode_enum',
      enum: ['manual', 'interval', 'event'],
      default: 'event',
    },
    refreshIntervalSec: { type: 'integer' },         // when refreshMode='interval'
    subscribeEvents: { type: 'jsonb' },              // when refreshMode='event': [eventName, ...]

    // Caching
    cacheTtlSec: { type: 'integer', default: 0 },    // 0 = no cache

    // Variables / parameters required by this dataset (for the filter UI)
    parameters: { type: 'jsonb' },                   // [{name, type, label, defaultValue}]

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['model'] },
    { columns: ['isActive'] },
  ]
}
