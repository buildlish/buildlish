import { BaseModel, Model } from '@buildlish/core'

/**
 * HrKpiSnapshot — daily (or configurable) snapshot of one HR KPI for
 * one scope (company / branch / department). Feeds trend charts,
 * anomaly detection, and the narrated insight loop. Snapshots are
 * append-only + never mutated; the current-value is the latest row.
 */
@Model({
  tableName: 'hr_kpi_snapshots',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One HR KPI value at one point in time for one scope.',
    module: 'hrms.analytics',
    nameField: 'kpiCode',
    summaryFields: ['kpiCode', 'scopeKind', 'scopeId', 'snapshotDate', 'value'],
  },
})
export class HrKpiSnapshot extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    kpiCode: {
      type: 'enum',
      enumName: 'hr_kpi_code_enum',
      enum: ['headcount_active', 'headcount_female_pct', 'attrition_12mo_pct', 'voluntary_attrition_12mo_pct', 'regretted_attrition_12mo_pct', 'time_to_fill_days', 'time_to_productivity_days', 'cost_per_hire', 'offer_acceptance_pct', 'diversity_gender_ratio', 'diversity_ethnicity_index', 'promotion_rate_12mo_pct', 'internal_mobility_pct', 'engagement_index', 'enps_score', 'training_hours_per_employee', 'certification_completion_pct', 'compa_ratio', 'pay_equity_gap_pct', 'absenteeism_days_per_employee', 'sickness_bradford_factor', 'overtime_pct_of_hours', 'safety_incident_rate', 'total_labour_cost', 'labour_cost_pct_of_revenue', 'contractor_ratio', 'span_of_control_avg', 'utilization_pct', 'billable_pct', 'benefits_enrollment_pct', 'timesheet_completeness_pct', 'case_first_response_hours_avg', 'case_resolution_hours_avg', 'case_csat_avg', 'asset_return_on_exit_pct', 'other'],
      required: true,
    },
    scopeKind: {
      type: 'enum',
      enumName: 'hr_kpi_scope_kind_enum',
      enum: ['company', 'branch', 'department', 'business_unit', 'job_position', 'grade', 'cohort'],
      required: true,
    },
    scopeId: { type: 'uuid' },
    scopeLabel: { type: 'string', length: 300 },

    snapshotDate: { type: 'date', required: true },
    granularity: {
      type: 'enum',
      enumName: 'hr_kpi_granularity_enum',
      enum: ['daily', 'weekly', 'monthly', 'quarterly', 'annual'],
      default: 'daily',
    },

    value: { type: 'decimal', precision: 20, scale: 6, required: true },
    unit: { type: 'string', length: 20 },
    currencyCode: { type: 'string', length: 10 },

    priorPeriodValue: { type: 'decimal', precision: 20, scale: 6 },
    yoyValue: { type: 'decimal', precision: 20, scale: 6 },
    changeAbsolute: { type: 'decimal', precision: 20, scale: 6 },
    changePercent: { type: 'decimal', precision: 8, scale: 3 },

    targetValue: { type: 'decimal', precision: 20, scale: 6 },
    varianceToTarget: { type: 'decimal', precision: 20, scale: 6 },

    aiAnomalyFlag: { type: 'boolean', default: false },
    aiAnomalyZScore: { type: 'decimal', precision: 6, scale: 3 },
    aiNarrative: { type: 'text' },
    aiSuggestedIntervention: { type: 'text' },

    computedBySource: {
      type: 'enum',
      enumName: 'hr_kpi_source_enum',
      enum: ['scheduled_cron', 'manual_recompute', 'event_trigger', 'external_import'],
      default: 'scheduled_cron',
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['kpiCode', 'scopeKind', 'scopeId', 'snapshotDate'] },
    { columns: ['snapshotDate'] },
    { columns: ['aiAnomalyFlag'] },
  ]
}
