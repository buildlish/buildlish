import { BaseModel, Model } from '@buildlish/core'

/**
 * HeadcountPlan — quarterly (or annual) headcount plan for one
 * department + branch: target opening headcount, target closing
 * headcount, planned hires, planned exits, budget. Feeds
 * position-control checks (hiring blocked when at cap) and
 * variance dashboards.
 */
@Model({
  tableName: 'hr_headcount_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Quarterly / annual headcount plan for a dept × branch.',
    module: 'hrms.analytics',
    nameField: 'name',
    summaryFields: ['code', 'name', 'periodStart', 'periodEnd', 'targetClosingHeadcount', 'state'],
  },
})
export class HeadcountPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'CASCADE' } },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    fiscalYear: { type: 'integer' },
    fiscalQuarter: { type: 'integer' },

    // Plan
    openingHeadcount: { type: 'integer' },
    targetClosingHeadcount: { type: 'integer' },
    plannedHires: { type: 'integer' },
    plannedInternalMovesIn: { type: 'integer' },
    plannedInternalMovesOut: { type: 'integer' },
    plannedExits: { type: 'integer' },
    plannedBackfills: { type: 'integer' },
    plannedContractorHires: { type: 'integer' },

    // Financial envelope
    budgetSalaryTotal: { type: 'decimal', precision: 18, scale: 2 },
    budgetTaxAndBenefits: { type: 'decimal', precision: 18, scale: 2 },
    budgetCurrency: { type: 'string', length: 10 },

    // Actuals (rolled up by kpi indexer / cron)
    actualHires: { type: 'integer', default: 0 },
    actualExits: { type: 'integer', default: 0 },
    actualClosingHeadcount: { type: 'integer' },
    actualSalarySpend: { type: 'decimal', precision: 18, scale: 2 },
    varianceHeadcount: { type: 'integer' },
    variancePercent: { type: 'decimal', precision: 6, scale: 2 },

    aiAttritionForecast: { type: 'integer' },
    aiClosingHeadcountForecast: { type: 'integer' },
    aiForecastConfidence: { type: 'decimal', precision: 4, scale: 3 },

    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    lockedForHiring: { type: 'boolean', default: false, help: 'When true, new hire requisitions above plan are blocked.' },

    state: {
      type: 'enum',
      enumName: 'hr_headcount_plan_state_enum',
      enum: ['draft', 'submitted', 'approved', 'active', 'closed', 'archived'],
      default: 'draft',
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId', 'departmentId', 'periodStart'] },
    { columns: ['state'] },
  ]
}
