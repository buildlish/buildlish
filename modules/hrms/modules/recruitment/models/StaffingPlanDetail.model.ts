import { BaseModel, Model } from '@buildlish/core'

/**
 * Staffing plan detail — per-role line in a staffing plan. One row
 * per (plan, role/grade/location) with planned hires + planned cost.
 * Job requisitions consume capacity here; the rollup shows variance
 * to plan.
 */
@Model({
  tableName: 'hr_staffing_plan_details',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StaffingPlanDetail extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'hr_staffing_plans', field: 'id', onDelete: 'CASCADE' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    locationCity: { type: 'string', length: 100 },
    locationCountry: { type: 'string', length: 100 },

    sequence: { type: 'integer', default: 10 },

    openingHeadcount: { type: 'integer', default: 0 },
    plannedHires: { type: 'integer', default: 0 },
    plannedAttrition: { type: 'integer', default: 0 },
    closingHeadcountTarget: { type: 'integer', default: 0 },

    requiredByDate: { type: 'date' },
    rolesAreCriticalPath: { type: 'boolean', default: false },

    plannedBasePerHire: { type: 'decimal', precision: 18, scale: 2 },
    plannedTotalCash: { type: 'decimal', precision: 18, scale: 2 },
    plannedTotalLine: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    requisitionsCreated: { type: 'integer', default: 0 },
    requisitionsApproved: { type: 'integer', default: 0 },
    requisitionsFilled: { type: 'integer', default: 0 },
    actualSpend: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    varianceHires: { type: 'integer' },
    varianceSpend: { type: 'decimal', precision: 18, scale: 2 },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['jobPositionId'] },
    { columns: ['payGradeId'] },
  ]
}
