import { BaseModel, Model } from '@buildlish/core'

/**
 * Tile — a single visualisation backed by a Dataset.
 *
 *   tileType:
 *     kpi          — single number (sum/avg/count) with delta vs prior period
 *     line         — line chart (date X)
 *     bar / column — categorical bars
 *     pie / donut  — share-of-total
 *     table        — raw rows with column formatting
 *     heatmap      — calendar heatmap
 *     funnel       — stage drop-off (sales pipeline)
 *     gauge        — single value vs target
 *     map          — geo by country/city
 *     custom       — registers a React component name from the widget registry
 */
@Model({
  tableName: 'rep_tiles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Tile extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    dashboardId: { type: 'uuid', required: true, reference: { table: 'rep_dashboards', field: 'id', onDelete: 'CASCADE' } },
    datasetId: { type: 'uuid', required: true, reference: { table: 'rep_datasets', field: 'id', onDelete: 'RESTRICT' } },

    title: { type: 'string', required: true, length: 200 },
    subtitle: { type: 'string', length: 300 },

    tileType: {
      type: 'enum',
      enumName: 'rep_tile_type_enum',
      enum: ['kpi', 'line', 'bar', 'column', 'area', 'pie', 'donut', 'table', 'heatmap', 'funnel', 'gauge', 'map', 'custom'],
      required: true,
    },

    // Chart config
    xField: { type: 'string', length: 100 },
    yFields: { type: 'jsonb' },                        // ['revenue', 'cost']
    seriesField: { type: 'string', length: 100 },       // for stacked / grouped
    aggregateField: { type: 'string', length: 100 },    // KPI / gauge primary metric

    // Comparison (vs prior period / target / forecast)
    comparisonMode: {
      type: 'enum',
      enumName: 'rep_tile_compare_enum',
      enum: ['none', 'previous_period', 'previous_year', 'target', 'forecast'],
      default: 'none',
    },
    targetValue: { type: 'decimal', precision: 24, scale: 6 },

    // Visual
    colorScheme: { type: 'string', length: 60 },
    valueFormat: { type: 'string', length: 60 },        // 'currency', '0.0%', '0,0', 'duration'
    customComponent: { type: 'string', length: 200 },   // when tileType='custom'

    // Drill-down — clicking a data point opens this dashboard or list view
    drilldownDashboardId: { type: 'uuid' },
    drilldownViewId: { type: 'string', length: 100 },

    // Position (also tracked in Dashboard.layout for whole-grid edits)
    layoutX: { type: 'integer', default: 0 },
    layoutY: { type: 'integer', default: 0 },
    layoutW: { type: 'integer', default: 4 },
    layoutH: { type: 'integer', default: 3 },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['dashboardId'] },
    { columns: ['datasetId'] },
  ]
}
