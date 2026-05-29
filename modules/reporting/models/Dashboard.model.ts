import { BaseModel, Model } from '@buildlish/core'

/**
 * Dashboard — drag-and-drop layout of tiles with global filter widgets.
 *
 * Filter widgets are auto-generated from a schema:
 *   [
 *     { key: 'periodStart', type: 'date', label: 'From',  default: 'firstOfMonth' },
 *     { key: 'periodEnd',   type: 'date', label: 'To',    default: 'today' },
 *     { key: 'partnerId',   type: 'relation', model: 'res_partner' },
 *     { key: 'campaign',    type: 'multi-select', options: { dataset: 'distinct_campaigns' } },
 *   ]
 *
 * Selected values are bound into each tile's dataset placeholders at fetch.
 */
@Model({
  tableName: 'rep_dashboards',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Dashboard extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    icon: { type: 'string', length: 100 },
    color: { type: 'string', length: 20 },

    // Layout: grid spec (column count + tile coords)
    layout: { type: 'jsonb' },                       // { cols: 12, tiles: [{tileId, x, y, w, h}] }

    // Global filter widget schema
    filterSchema: { type: 'jsonb' },

    // Visibility / sharing
    ownerId: { type: 'uuid' },
    isPublic: { type: 'boolean', default: false },
    isFavorite: { type: 'boolean', default: false },
    pinnedToHome: { type: 'boolean', default: false },

    // Theme
    theme: {
      type: 'enum',
      enumName: 'rep_dashboard_theme_enum',
      enum: ['auto', 'light', 'dark', 'executive', 'minimal'],
      default: 'auto',
    },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ownerId'] },
    { columns: ['pinnedToHome'] },
  ]
}
