import { BaseModel, Model } from '@buildlish/core'

/**
 * Retention risk signal — a named rule that, when it fires for an
 * employee, contributes weight to their composite retention score.
 * The rule expression is stored as a domain (the same `[field, op,
 * value]` array shape ApiRouter already accepts), so signals are
 * data-defined: HR can tune thresholds without code changes.
 *
 * Buildlish's edge here is the breadth of data we can scan: comp,
 * leaves, attendance, appraisals, surveys, 1:1s, career convs,
 * promotions, transfers, grievances, kudos, FNF, learning. Each
 * already lives in a table — signals are SELECT predicates against
 * those tables.
 *
 * Seed catalog (from the book + modern HRMS): no salary increase in
 * 18 months, manager change in last 6 months, engagement score drop
 * > 10 points QoQ, 3+ skipped 1:1s, mood "rough" 3 weeks running,
 * critical-skill holder with no successor, no kudos in 6 months,
 * grievance raised, declined appointment letter, comp band penetration
 * below 25%, refresh equity none in 2 years, comparatio < 0.8,
 * high-performer with low engagement, career conversation flagged
 * high flight risk by employee, leave taken > average + 1σ for role,
 * exit interview from 9-box neighbour, low promotion velocity vs
 * peers, public LinkedIn job change…
 */
@Model({
  tableName: 'hr_retention_risk_signals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RetentionRiskSignal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    signalCategory: {
      type: 'enum',
      enumName: 'hr_retention_signal_category_enum',
      enum: ['compensation', 'engagement', 'performance', 'manager_relationship', 'career_growth', 'workload_wellbeing', 'attendance', 'tenure', 'team_dynamics', 'recognition', 'lifecycle', 'external_signal', 'risk_proxy', 'other'],
      required: true,
    },

    signalKind: {
      type: 'enum',
      enumName: 'hr_retention_signal_kind_enum',
      enum: ['no_salary_increase_window', 'comp_below_band', 'comp_below_market', 'manager_change_recent', 'multiple_manager_changes', 'engagement_drop', 'enps_detractor', 'low_engagement_score', 'high_workload_streak', 'low_mood_streak', 'skipped_one_on_ones', 'no_career_conversation', 'employee_flight_risk_self_reported', 'manager_flight_risk_reported', 'no_promotion_in_window', 'low_promotion_velocity_vs_peers', 'critical_skill_no_successor', 'appraisal_rating_drop', 'pip_active', 'no_kudos_window', 'grievance_active', 'overtime_streak', 'attendance_degradation', 'leaves_above_norm', 'declined_letter', 'tenure_milestone', 'training_underutilised', 'pulse_negative_streak', 'comparatio_low', 'no_equity_refresh_window', 'external_signal', 'composite_rule'],
      required: true,
    },

    domain: { type: 'jsonb' },
    thresholdValue: { type: 'decimal', precision: 18, scale: 4 },
    thresholdUnit: { type: 'string', length: 60 },
    windowDays: { type: 'integer' },
    aggregation: {
      type: 'enum',
      enumName: 'hr_retention_signal_agg_enum',
      enum: ['exists', 'count', 'sum', 'avg', 'min', 'max', 'streak', 'rate_of_change', 'percentile'],
      default: 'exists',
    },

    sourceTable: { type: 'string', length: 100 },
    sourceField: { type: 'string', length: 100 },

    weight: { type: 'decimal', precision: 6, scale: 2, default: '10' },
    severity: {
      type: 'enum',
      enumName: 'hr_retention_signal_severity_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    expiresAfterDays: { type: 'integer' },
    cooldownDays: { type: 'integer' },

    appliesToAllEmployees: { type: 'boolean', default: true },
    appliesToGradeIds: { type: 'jsonb' },
    appliesToDepartmentIds: { type: 'jsonb' },
    appliesToEmploymentTypes: { type: 'jsonb' },
    eligibilityRule: { type: 'text' },

    recommendedActions: { type: 'jsonb' },
    explanationTemplate: { type: 'text' },

    isLeading: { type: 'boolean', default: true },
    isProtected: { type: 'boolean', default: false },
    showToManager: { type: 'boolean', default: true },
    showToEmployee: { type: 'boolean', default: false },
    notifyOnTrigger: { type: 'boolean', default: false },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['signalCategory'] },
    { columns: ['signalKind'] },
    { columns: ['isActive'] },
  ]
}
