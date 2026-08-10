import { BaseModel, Model } from '@buildlish/core'

/**
 * SchedulingPolicy — the objective function + hard constraints the
 * shift auto-scheduler must respect. One policy per branch (or company
 * default). This is the "corporate rulebook" the AI can never break:
 * labour-law rest-hour minimums, max consecutive nights, minor-worker
 * caps, overtime budget ceilings.
 *
 * The auto-scheduler skill loads this row at the top of every run and
 * feeds it as `system_prompt` context so the LLM (and any downstream
 * ILP solver) prunes candidate assignments that would violate hard
 * constraints, and penalises those that would violate soft ones.
 */
@Model({
  tableName: 'hr_scheduling_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Hard + soft constraints for the shift auto-scheduler: labour-law limits, overtime caps, fairness thresholds.',
    module: 'hrms.attendance',
    nameField: 'name',
    summaryFields: ['name', 'branchId', 'minRestHours', 'maxConsecutiveDays', 'maxOvertimeHoursPerWeek'],
  },
})
export class SchedulingPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    isCompanyDefault: { type: 'boolean', default: false },

    // ── Hard constraints (violation = candidate pruned) ─────────
    minRestHoursBetweenShifts: { type: 'integer', default: 11, help: 'EU Working Time Directive default is 11h.' },
    minWeeklyRestHours: { type: 'integer', default: 24 },
    maxConsecutiveDaysOn: { type: 'integer', default: 6 },
    maxConsecutiveNightsOn: { type: 'integer', default: 3 },
    maxHoursPerDay: { type: 'decimal', precision: 5, scale: 2, default: 13 },
    maxHoursPerWeek: { type: 'decimal', precision: 6, scale: 2, default: 48, help: 'EU WTD default cap.' },
    maxHoursPerFourWeeks: { type: 'decimal', precision: 7, scale: 2 },
    minShiftLengthMinutes: { type: 'integer', default: 240 },
    maxShiftLengthMinutes: { type: 'integer', default: 720 },
    mustHonourApprovedLeave: { type: 'boolean', default: true },
    mustHonourApprovedBlackout: { type: 'boolean', default: true },
    honourReligiousObservance: { type: 'boolean', default: true },
    honourMinorRestrictions: { type: 'boolean', default: true },
    honourPregnancyRestrictions: { type: 'boolean', default: true },
    honourDoctorNoteRestrictions: { type: 'boolean', default: true },

    // ── Overtime governance ────────────────────────────────────
    maxOvertimeHoursPerWeek: { type: 'decimal', precision: 5, scale: 2, default: 12 },
    maxOvertimeHoursPerEmployeePerMonth: { type: 'decimal', precision: 6, scale: 2, default: 40 },
    overtimeBudgetPerWeek: { type: 'decimal', precision: 18, scale: 2 },
    overtimeBudgetCurrency: { type: 'string', length: 10 },
    requireManagerApprovalForOvertime: { type: 'boolean', default: true },

    // ── Soft constraints (violation = score penalty) ───────────
    fairnessTargetGiniIndex: { type: 'decimal', precision: 4, scale: 3, default: 0.15, help: 'Lower = more equal hour distribution.' },
    fairnessWeightPercent: { type: 'integer', default: 30 },
    preferenceWeightPercent: { type: 'integer', default: 30 },
    coverageWeightPercent: { type: 'integer', default: 40 },
    penaltyPerBrokenPreference: { type: 'integer', default: 10 },
    penaltyPerNightBeyondPref: { type: 'integer', default: 15 },
    penaltyPerConsecutiveBeyondPref: { type: 'integer', default: 20 },

    // ── Fairness rotation ──────────────────────────────────────
    weekendRotationCadenceWeeks: { type: 'integer', default: 2 },
    holidayRotationCadenceYears: { type: 'integer', default: 2 },
    rotateUndesirableShiftsFairly: { type: 'boolean', default: true },

    // ── Auto-apply thresholds ──────────────────────────────────
    autoApplyConfidenceThreshold: { type: 'decimal', precision: 4, scale: 3, default: 0.92, help: 'Above this, applied without asking. Below, queued as AiSuggestion.' },
    autoApplyRequiresZeroViolations: { type: 'boolean', default: true },
    autoApplyRequiresMinCoveragePercent: { type: 'decimal', precision: 5, scale: 2, default: 100 },
    autoApplyRequiresManagerReviewFirstNRuns: { type: 'integer', default: 5, help: 'Cold-start guard — even high-confidence runs require manager review for the first N runs.' },

    // ── Notification cadence ───────────────────────────────────
    notifyManagerLeadDays: { type: 'integer', default: 7 },
    notifyEmployeeLeadDays: { type: 'integer', default: 5 },
    escalateShortfallToBranchManager: { type: 'boolean', default: true },

    // ── Cross-branch coverage ──────────────────────────────────
    allowCrossBranchCoverage: { type: 'boolean', default: false },
    maxCrossBranchDistanceKm: { type: 'integer' },
    crossBranchTravelReimbursedPerKm: { type: 'decimal', precision: 8, scale: 4 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId'] },
    { columns: ['isCompanyDefault'] },
  ]
}
