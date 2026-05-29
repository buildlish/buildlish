import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionAssignment — links a sales rep to a plan for a period.
 * One rep can be on multiple plans (base + SPIFF + team bonus).
 * Carries the rep's quota for the period so quota-based plans can
 * compute attainment without a separate quota table.
 */
@Model({
  tableName: 'ops_commission_assignments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'ops_commission_plans', field: 'id', onDelete: 'CASCADE' } },
    salesRepUserId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },

    roleCode: { type: 'string', length: 60 },                                    // 'AE','SDR','manager'

    // ─── Period & quota ───────────────────────────────────────────
    cycleStartDate: { type: 'date', required: true },
    cycleEndDate: { type: 'date', required: true },
    currencyCode: { type: 'string', length: 3 },
    quotaAmount: { type: 'decimal', precision: 24, scale: 6 },
    quotaUnits: { type: 'integer' },
    attainmentPct: { type: 'decimal', precision: 9, scale: 4 },                   // cached
    earnedToDate: { type: 'decimal', precision: 24, scale: 6, default: '0' },     // cached

    // ─── Overrides per-assignment ─────────────────────────────────
    rateOverridePercent: { type: 'decimal', precision: 9, scale: 4 },
    capOverride: { type: 'decimal', precision: 24, scale: 6 },
    splitWeightPct: { type: 'decimal', precision: 5, scale: 2, default: '100.00' },

    // ─── Lifecycle ────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_commission_assignment_state_enum',
      enum: ['draft', 'active', 'paused', 'completed', 'terminated_early'],
      required: true,
      default: 'active',
    },
    activatedAt: { type: 'datetime' },
    pausedAt: { type: 'datetime' },
    terminatedAt: { type: 'datetime' },
    terminationReason: { type: 'string', length: 300 },

    // ─── Signature / approval ─────────────────────────────────────
    repAcceptedAt: { type: 'datetime' },                                          // signed off
    managerApprovedAt: { type: 'datetime' },
    managerApprovedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['planId', 'salesRepUserId', 'cycleStartDate'] },
    { columns: ['salesRepUserId', 'state'] },
    { columns: ['salesTeamId', 'cycleEndDate'] },
  ]
}
