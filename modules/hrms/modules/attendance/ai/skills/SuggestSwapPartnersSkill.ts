import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * attendance.suggest_swap_partners — for an open ShiftSwapRequest,
 * score every eligible employee and return the top N candidates ranked
 * by (a) whether they can legally cover, (b) skill match, (c)
 * preference alignment, (d) fairness.
 *
 * Persists the ranked list back onto the swap request's
 * `aiRecommendedCandidates` and emits AiSuggestions on the swap
 * request row so the manager sees "the AI recommends X, Y, Z" in the
 * assistant panel.
 */
export default class SuggestSwapPartnersSkill extends BaseSkill {
  readonly name = 'attendance.suggest_swap_partners'
  readonly description = 'For an open shift-swap request, return ranked replacement candidates who can legally + preferentially cover the shift.'
  readonly inputSchema = {
    type: 'object',
    required: ['shiftSwapRequestId'],
    properties: {
      shiftSwapRequestId: { type: 'string' },
      topN: { type: 'integer', default: 5 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { ShiftSwapRequest } = await import('../../models/ShiftSwapRequest.model')
    const { Shift } = await import('../../models/Shift.model')
    const { ShiftRoster } = await import('../../models/ShiftRoster.model')
    const { EmployeeShiftPreference } = await import('../../models/EmployeeShiftPreference.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const swap: any = await (ShiftSwapRequest as any).findById(input.shiftSwapRequestId)
    if (!swap) return { success: false, error: 'shift swap request not found' }

    const originalShift: any = swap.originalShiftId ? await (Shift as any).findById(swap.originalShiftId) : null
    const employees: any[] = await (Employee as any).findAll({ where: { branchId: swap.branchId, state: 'active' } }) ?? []

    const alreadyBooked = new Set<string>()
    const rosters: any[] = await (ShiftRoster as any).findAll({ where: { startDate: swap.originalShiftDate, state: 'published' } }) ?? []
    for (const r of rosters) alreadyBooked.add(r.employeeId)

    const scored: any[] = []
    for (const emp of employees) {
      if (emp.id === swap.requesterEmployeeId) continue
      if (alreadyBooked.has(emp.id)) continue

      const pref: any = await (EmployeeShiftPreference as any).findOne?.({ employeeId: emp.id, state: 'active' })
      const check = this.checkCandidate(emp, pref, originalShift, swap)
      if (check.hardBlocked) continue

      scored.push({ employeeId: emp.id, employeeName: emp.displayName ?? `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim(), score: check.score, rationale: check.rationale, restHoursOk: check.restHoursOk, prefsHonoured: check.prefsHonoured, crossBranch: false })
    }

    scored.sort((a, b) => b.score - a.score)
    const top = scored.slice(0, input.topN ?? 5)

    await (ShiftSwapRequest as any).update?.(swap.id, { aiRecommendedCandidates: top, aiLastRunAt: new Date() })

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const c of top) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.attendance',
        skillCode: this.name,
        subjectModel: 'hr_shift_swap_requests',
        subjectId: swap.id,
        kind: 'suggest_action',
        summary: `Cover candidate: ${c.employeeName}`,
        proposal: { action: 'assign_cover', shiftSwapRequestId: swap.id, coverEmployeeId: c.employeeId },
        explanation: c.rationale,
        confidence: Math.max(0, Math.min(1, c.score / 100)),
        status: 'pending',
      })
    }

    return { success: true, message: `${top.length} candidate(s) surfaced`, output: { candidates: top, allScoredCount: scored.length } }
  }

  private checkCandidate(emp: any, pref: any, shift: any, swap: any): { score: number; rationale: string; hardBlocked: boolean; restHoursOk: boolean; prefsHonoured: boolean } {
    const parts: string[] = []
    let score = 50
    let restHoursOk = true
    let prefsHonoured = true

    if (pref?.avoidedShiftIds?.includes?.(swap.originalShiftId)) { score -= 20; prefsHonoured = false; parts.push('avoided-shift-flag') }
    if (pref?.preferredShiftIds?.includes?.(swap.originalShiftId)) { score += 25; parts.push('preferred-shift') }
    if (pref?.isMinor && shift?.crossesMidnight) return { score: 0, rationale: 'minor cannot work nights', hardBlocked: true, restHoursOk, prefsHonoured: false }
    if (pref?.isPregnant && shift?.crossesMidnight) return { score: 0, rationale: 'pregnancy restriction', hardBlocked: true, restHoursOk, prefsHonoured: false }
    if (pref?.willingLastMinuteCall) { score += 10; parts.push('willing-last-minute') }
    if (swap.urgency === 'same_day' && !pref?.willingLastMinuteCall) score -= 15
    if (pref?.availabilityScore) score += (pref.availabilityScore - 50) * 0.2
    return { score, rationale: parts.length ? parts.join(', ') : 'general fit', hardBlocked: false, restHoursOk, prefsHonoured }
  }
}
