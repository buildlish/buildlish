import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * ShiftSwapRequest — employee-initiated request to swap or hand off a
 * shift. Three shapes:
 *
 *   1. `direct_swap` — swap with a specific colleague's shift
 *   2. `giveaway` — post it to the marketplace, anyone eligible can take
 *   3. `bid` — colleagues bid to cover; requester (or manager) picks
 *
 * The `attendance.suggest_swap_partners` AI skill runs against `open`
 * requests and produces AiSuggestions on this row: "these 3 employees
 * are the highest-coverage-score candidates to take shift X, given
 * skill fit, rest hours, preferences, and fairness."
 */
@Model({
  tableName: 'hr_shift_swap_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Employee-initiated request to swap or give away a shift. The AI recommends best coverage candidates.',
    module: 'hrms.attendance',
    nameField: 'code',
    summaryFields: ['code', 'requesterEmployeeId', 'kind', 'originalShiftDate', 'state'],
  },
})
export class ShiftSwapRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    requesterEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },

    kind: {
      type: 'enum',
      enumName: 'hr_shift_swap_kind_enum',
      enum: ['direct_swap', 'giveaway', 'bid'],
      required: true,
    },

    // ── Original shift being given up ─────────────────────────
    originalRosterId: { type: 'uuid', reference: { table: 'hr_shift_rosters', field: 'id', onDelete: 'CASCADE' } },
    originalShiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },
    originalShiftDate: { type: 'date', required: true },
    originalShiftStart: { type: 'string', length: 5 },
    originalShiftEnd: { type: 'string', length: 5 },
    reason: { type: 'text' },
    urgency: {
      type: 'enum',
      enumName: 'hr_shift_swap_urgency_enum',
      enum: ['low', 'normal', 'urgent', 'same_day', 'no_show_replacement'],
      default: 'normal',
    },

    // ── Target (for direct swap) ──────────────────────────────
    targetEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    targetRosterId: { type: 'uuid', reference: { table: 'hr_shift_rosters', field: 'id', onDelete: 'SET NULL' } },
    targetShiftDate: { type: 'date' },
    targetShiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },
    targetResponseAt: { type: 'datetime' },
    targetResponseNote: { type: 'text' },
    targetAccepted: { type: 'boolean' },

    // ── Marketplace (for giveaway / bid) ─────────────────────
    incentiveAmount: { type: 'decimal', precision: 18, scale: 2 },
    incentiveCurrencyCode: { type: 'string', length: 10 },
    incentiveKind: {
      type: 'enum',
      enumName: 'hr_shift_swap_incentive_enum',
      enum: ['none', 'cash_bonus', 'time_off_in_lieu', 'meal_voucher', 'points'],
      default: 'none',
    },
    biddingClosesAt: { type: 'datetime' },
    winningBidderEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    winningBidAmount: { type: 'decimal', precision: 18, scale: 2 },

    // ── AI ────────────────────────────────────────────────────
    aiRecommendedCandidates: { type: 'jsonb', help: 'Array of {employeeId, score, rationale, restHoursOk, prefsHonoured, crossBranch} sorted best-first.' },
    aiSuggestionIds: { type: 'jsonb', help: 'Array of hr_ai_suggestions ids emitted for this swap request.' },
    aiLastRunAt: { type: 'datetime' },

    // ── Manager approval ──────────────────────────────────────
    managerApprovalRequired: { type: 'boolean', default: true },
    managerApprovedAt: { type: 'datetime' },
    managerApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    managerDeclinedReason: { type: 'text' },

    // ── Finalisation ──────────────────────────────────────────
    coverEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' }, help: 'Whoever finally took the shift.' },
    newRosterIdForCover: { type: 'uuid', reference: { table: 'hr_shift_rosters', field: 'id', onDelete: 'SET NULL' } },
    newRosterIdForRequester: { type: 'uuid', reference: { table: 'hr_shift_rosters', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_shift_swap_state_enum',
      enum: ['draft', 'open', 'awaiting_target', 'awaiting_manager', 'bidding', 'accepted', 'covered', 'declined', 'cancelled', 'expired'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['requesterEmployeeId', 'originalShiftDate'] },
    { columns: ['targetEmployeeId'] },
    { columns: ['state'] },
    { columns: ['originalShiftDate'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'covered', managerApprovedAt: new Date() })
      eventBus.emit('shift_swap:approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} swap(s) approved`, type: 'success' as const }
  }

  static async actionDecline(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'declined' })
      eventBus.emit('shift_swap:declined', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} swap(s) declined`, type: 'warning' as const }
  }
}
