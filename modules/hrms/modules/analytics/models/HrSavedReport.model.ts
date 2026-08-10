import { BaseModel, Model } from '@buildlish/core'

/**
 * HrSavedReport — a stored report definition: source model, filters,
 * grouping, columns, scheduled delivery. Reused by dashboard widgets
 * (table-kind) and by the periodic-report mailer.
 */
@Model({
  tableName: 'hr_saved_reports',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Saved report definition: source model, filters, grouping, delivery.',
    module: 'hrms.analytics',
    nameField: 'name',
    summaryFields: ['code', 'name', 'sourceModel', 'deliveryCadence', 'ownerEmployeeId'],
  },
})
export class HrSavedReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    sourceModel: { type: 'string', required: true, length: 100 },
    filters: { type: 'jsonb' },
    columns: { type: 'jsonb' },
    groupBy: { type: 'jsonb' },
    orderBy: { type: 'jsonb' },
    rowLimit: { type: 'integer' },
    displayKind: {
      type: 'enum',
      enumName: 'hr_saved_report_display_enum',
      enum: ['table', 'pivot', 'bar_chart', 'line_chart', 'stacked_bar', 'area', 'donut', 'sankey', 'heatmap'],
      default: 'table',
    },
    deliveryCadence: {
      type: 'enum',
      enumName: 'hr_saved_report_delivery_enum',
      enum: ['on_demand', 'daily', 'weekly', 'monthly', 'quarterly', 'annual'],
      default: 'on_demand',
    },
    deliveryDayOfWeek: {
      type: 'enum',
      enumName: 'hr_saved_report_delivery_day_enum',
      enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
    },
    deliveryHourLocal: { type: 'integer' },
    deliveryRecipientEmails: { type: 'jsonb' },
    deliveryFormat: {
      type: 'enum',
      enumName: 'hr_saved_report_format_enum',
      enum: ['inline_html', 'csv', 'xlsx', 'pdf'],
      default: 'inline_html',
    },
    lastRunAt: { type: 'datetime' },
    nextRunAt: { type: 'datetime' },
    aiInsightsEnabled: { type: 'boolean', default: true },
    isPublic: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ownerEmployeeId'] },
    { columns: ['sourceModel'] },
  ]
}
