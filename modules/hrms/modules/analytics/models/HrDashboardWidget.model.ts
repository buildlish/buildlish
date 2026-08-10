import { BaseModel, Model } from '@buildlish/core'

/**
 * HrDashboardWidget — one tile / chart on an HrDashboard. Points at
 * a KPI (via `kpiCode`) or a saved report, with its own visualisation
 * config. AI-narration can be attached per-widget so the tile shows
 * "Headcount up 4% — the driver is Engineering back-fills."
 */
@Model({
  tableName: 'hr_dashboard_widgets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A single widget on a dashboard (KPI card, chart, table).',
    module: 'hrms.analytics',
    nameField: 'title',
    summaryFields: ['dashboardId', 'title', 'widgetKind', 'kpiCode'],
  },
})
export class HrDashboardWidget extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    dashboardId: { type: 'uuid', required: true, reference: { table: 'hr_dashboards', field: 'id', onDelete: 'CASCADE' } },
    title: { type: 'string', length: 200 },
    subtitle: { type: 'string', length: 300 },
    widgetKind: {
      type: 'enum',
      enumName: 'hr_dashboard_widget_kind_enum',
      enum: ['kpi_card', 'line_chart', 'bar_chart', 'stacked_bar', 'area_chart', 'donut', 'pie', 'gauge', 'heatmap', 'funnel', 'table', 'org_chart', 'map', 'nine_box', 'ai_narrative', 'text_note', 'iframe'],
      required: true,
    },
    kpiCode: { type: 'string', length: 60 },
    savedReportId: { type: 'uuid', reference: { table: 'hr_saved_reports', field: 'id', onDelete: 'SET NULL' } },

    scopeKind: { type: 'string', length: 40 },
    scopeId: { type: 'uuid' },
    period: {
      type: 'enum',
      enumName: 'hr_dashboard_widget_period_enum',
      enum: ['this_month', 'last_month', 'this_quarter', 'ytd', 'trailing_30d', 'trailing_90d', 'trailing_365d', 'custom'],
      default: 'trailing_90d',
    },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },

    // Visualisation
    groupBy: { type: 'string', length: 60 },
    segmentBy: { type: 'string', length: 60 },
    colorPalette: { type: 'string', length: 40 },
    showTarget: { type: 'boolean', default: true },
    showSparkline: { type: 'boolean', default: true },
    showComparison: { type: 'boolean', default: true },
    unit: { type: 'string', length: 20 },

    // Layout
    positionX: { type: 'integer', default: 0 },
    positionY: { type: 'integer', default: 0 },
    spanCols: { type: 'integer', default: 4 },
    spanRows: { type: 'integer', default: 2 },

    // AI
    aiNarrateEnabled: { type: 'boolean', default: true },
    aiLatestNarrative: { type: 'text' },
    aiLatestNarrativeAt: { type: 'datetime' },
    aiDrilldownSuggestions: { type: 'jsonb' },

    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['dashboardId'] },
    { columns: ['kpiCode'] },
  ]
}
