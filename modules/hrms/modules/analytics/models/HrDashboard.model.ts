import { BaseModel, Model } from '@buildlish/core'

/**
 * HrDashboard — a named dashboard the user opens in the UI. Owns
 * layout + widgets. Personal dashboards have `ownerEmployeeId` and
 * are not shared; company / team dashboards are visible per ACL.
 */
@Model({
  tableName: 'hr_dashboards',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A dashboard: layout + widgets. Personal, team, or company-wide.',
    module: 'hrms.analytics',
    nameField: 'name',
    summaryFields: ['code', 'name', 'audienceKind', 'ownerEmployeeId', 'isDefault'],
  },
})
export class HrDashboard extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    audienceKind: {
      type: 'enum',
      enumName: 'hr_dashboard_audience_kind_enum',
      enum: ['personal', 'team', 'company_hr', 'company_all', 'exec', 'board', 'compliance', 'dei_council', 'safety'],
      default: 'personal',
    },
    layout: { type: 'jsonb', help: 'Grid layout (rows/columns/spans) + widget ids.' },
    filters: { type: 'jsonb', help: 'Dashboard-scoped filters (period, branch, dept, etc.).' },
    isDefault: { type: 'boolean', default: false },
    isFavorite: { type: 'boolean', default: false },
    lastViewedAt: { type: 'datetime' },
    viewCount: { type: 'integer', default: 0 },
    aiInsightsEnabled: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ownerEmployeeId'] },
    { columns: ['audienceKind'] },
  ]
}
