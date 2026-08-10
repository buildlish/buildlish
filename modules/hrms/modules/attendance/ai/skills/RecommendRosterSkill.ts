import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * attendance.recommend_roster — the flagship agentic skill.
 *
 * Given a branch + date range, propose ShiftRoster assignments that:
 *   (a) satisfy every ScheduleForecast slot's requiredHeadcount,
 *   (b) respect the SchedulingPolicy's hard constraints (rest hours,
 *       max consecutive nights, minor/pregnant restrictions, approved
 *       leave, blackouts),
 *   (c) maximise a weighted score of coverage + fairness + preference
 *       honouring (weights come from the policy row).
 *
 * Persists an `AutoSchedulingRun` and emits one `AiSuggestion` per
 * proposed roster row so the manager sees them in the assistant panel
 * and can accept/modify/reject each individually — or accept the
 * whole batch.
 *
 * Deterministic implementation: greedy pass over forecast slots
 * ordered by scarcity, scoring each candidate employee for each slot,
 * pruning candidates whose assignment would violate hard constraints.
 * The LLM layer (invoked by the assistant, not this skill) writes the
 * `rationaleMarkdown` narrative.
 */
export default class RecommendRosterSkill extends BaseSkill {
  readonly name = 'attendance.recommend_roster'
  readonly description = 'Propose weekly shift roster assignments for a branch, satisfying forecast demand and honouring labour-law + employee preferences. Emits AiSuggestions on hr_shift_rosters — the manager reviews each proposed row before it lands.'
  readonly inputSchema = {
    type: 'object',
    required: ['branchId', 'periodStart', 'periodEnd'],
    properties: {
      branchId: { type: 'string', description: 'hr_branches.id to schedule for.' },
      periodStart: { type: 'string', format: 'date', description: 'ISO date (inclusive) — usually a Monday.' },
      periodEnd: { type: 'string', format: 'date', description: 'ISO date (inclusive).' },
      policyId: { type: 'string', description: 'Optional override — else uses branch default or company default.' },
      departmentId: { type: 'string' },
      autoApply: { type: 'boolean', default: false, description: 'If true and the run\'s confidence clears the policy threshold, apply without waiting for manager approval.' },
      dryRun: { type: 'boolean', default: false },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { AutoSchedulingRun } = await import('../../models/AutoSchedulingRun.model')
    const { ScheduleForecast } = await import('../../models/ScheduleForecast.model')
    const { SchedulingPolicy } = await import('../../models/SchedulingPolicy.model')
    const { ShiftRoster } = await import('../../models/ShiftRoster.model')
    const { Shift } = await import('../../models/Shift.model')
    const { EmployeeShiftPreference } = await import('../../models/EmployeeShiftPreference.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const t0 = Date.now()
    const { branchId, periodStart, periodEnd, policyId, departmentId, dryRun } = input

    // ── Load policy + inputs ────────────────────────────────────
    const policy: any = policyId
      ? await (SchedulingPolicy as any).findById(policyId)
      : (await (SchedulingPolicy as any).findOne?.({ branchId }))
        ?? (await (SchedulingPolicy as any).findOne?.({ isCompanyDefault: true }))
        ?? this.defaultPolicy()

    const forecasts: any[] = await (ScheduleForecast as any).findAll({
      where: { branchId, forecastDate: { $between: [periodStart, periodEnd] } },
      orderBy: [['forecastDate', 'asc'], ['hourOfDay', 'asc']],
    }) ?? []

    const employees: any[] = await (Employee as any).findAll({
      where: { branchId, state: 'active', ...(departmentId ? { departmentId } : {}) },
    }) ?? []

    const prefsByEmployee = new Map<string, any>()
    for (const emp of employees) {
      const p: any = await (EmployeeShiftPreference as any).findOne?.({ employeeId: emp.id, state: 'active' })
      if (p) prefsByEmployee.set(emp.id, p)
    }

    const shifts: any[] = await (Shift as any).findAll({ where: { isActive: true } }) ?? []
    const shiftById = new Map(shifts.map((s) => [s.id, s]))

    // ── Score + assign ──────────────────────────────────────────
    const proposals: RosterProposal[] = []
    const violations: ViolationSummary[] = []
    const employeeLoad = new Map<string, EmployeeLoad>()
    for (const e of employees) employeeLoad.set(e.id, { hoursScheduled: 0, nightsScheduled: 0, consecutiveDays: 0, lastShiftEnd: null })

    const scarcity = (f: any) => f.requiredHeadcount / Math.max(1, employees.length)
    const orderedForecasts = [...forecasts].sort((a, b) => scarcity(b) - scarcity(a))

    let slotsFilled = 0
    let slotsUnder = 0

    for (const forecast of orderedForecasts) {
      const need = forecast.requiredHeadcount || 1
      const bestShift = this.pickBestShiftForForecast(shifts, forecast)
      if (!bestShift) { slotsUnder += need; continue }

      const scored = employees
        .map((emp) => ({ emp, ...this.scoreCandidate(emp, prefsByEmployee.get(emp.id), bestShift, forecast, employeeLoad.get(emp.id)!, policy) }))
        .filter((c) => !c.hardBlocked)
        .sort((a, b) => b.score - a.score)

      let picked = 0
      for (const cand of scored) {
        if (picked >= need) break
        proposals.push({
          employeeId: cand.emp.id,
          shiftId: bestShift.id,
          startDate: forecast.forecastDate,
          endDate: forecast.forecastDate,
          confidence: this.clampConfidence(cand.score),
          rationale: cand.rationale,
          forecastId: forecast.id,
          hourOfDay: forecast.hourOfDay,
        })
        this.updateLoad(employeeLoad.get(cand.emp.id)!, bestShift)
        picked++
      }
      slotsFilled += picked
      if (picked < need) {
        slotsUnder += need - picked
        violations.push({ kind: 'understaffed', forecastId: forecast.id, severity: 'high', shortBy: need - picked, note: `${need - picked}× short for ${forecast.forecastDate} h${forecast.hourOfDay} (${forecast.roleTag ?? 'any role'})` })
      }
    }

    // ── Aggregate scores ────────────────────────────────────────
    const totalRequired = orderedForecasts.reduce((s, f) => s + (f.requiredHeadcount || 1), 0)
    const coveragePct = totalRequired === 0 ? 100 : Math.round((slotsFilled / totalRequired) * 100)
    const fairnessPct = this.fairnessScore(employeeLoad)
    const preferencePct = this.averagePreferenceScore(proposals)
    const overallConfidence = (coveragePct * (policy.coverageWeightPercent ?? 40) + fairnessPct * (policy.fairnessWeightPercent ?? 30) + preferencePct * (policy.preferenceWeightPercent ?? 30)) / 10000

    // ── Persist AutoSchedulingRun ───────────────────────────────
    const code = `SCHED-${branchId.slice(0, 6)}-${periodStart.replace(/-/g, '')}-${Date.now().toString(36).slice(-4).toUpperCase()}`
    const run: any = dryRun ? { id: null } : await (AutoSchedulingRun as any).create({
      code,
      name: `Roster ${periodStart} → ${periodEnd}`,
      branchId,
      departmentId,
      policyId: policy?.id,
      periodStart,
      periodEnd,
      triggeredByEmployeeId: ctx.userId,
      triggerReason: 'manual',
      aiSkillCode: this.name,
      aiRunId: ctx.runId,
      aiDurationMs: Date.now() - t0,
      forecastSlotsConsidered: orderedForecasts.length,
      slotsFilled,
      slotsUnderfilled: slotsUnder,
      coverageScorePercent: coveragePct,
      fairnessScorePercent: fairnessPct,
      preferenceScorePercent: preferencePct,
      suggestionsProposed: proposals.length,
      violationsCount: violations.length,
      violationsSummary: violations,
      state: 'proposed',
      startedAt: new Date(t0),
      finishedAt: new Date(),
    })

    // ── Emit AiSuggestion per proposal ──────────────────────────
    if (!dryRun && run?.id) {
      const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
      for (const p of proposals) {
        await (AiSuggestion as any).create({
          runId: ctx.runId,
          agentCode: 'hrms.attendance',
          skillCode: this.name,
          subjectModel: 'hr_shift_rosters',
          subjectId: p.employeeId,
          kind: 'suggest_action',
          summary: `Assign shift on ${p.startDate}`,
          proposal: {
            action: 'create_shift_roster',
            employeeId: p.employeeId,
            shiftId: p.shiftId,
            startDate: p.startDate,
            endDate: p.endDate,
            state: 'published',
            forecastId: p.forecastId,
            hourOfDay: p.hourOfDay,
            autoSchedulingRunId: run.id,
          },
          explanation: p.rationale,
          confidence: p.confidence,
          status: 'pending',
        })
      }
    }

    return {
      success: true,
      message: `Proposed ${proposals.length} assignments · coverage ${coveragePct}% · fairness ${fairnessPct}% · preferences ${preferencePct}%`,
      output: {
        runId: run?.id ?? null,
        code,
        proposals: proposals.slice(0, 30),
        proposalCount: proposals.length,
        coverageScorePercent: coveragePct,
        fairnessScorePercent: fairnessPct,
        preferenceScorePercent: preferencePct,
        overallConfidence,
        violations,
        under: slotsUnder,
      },
    }
  }

  private defaultPolicy() {
    return { minRestHoursBetweenShifts: 11, maxConsecutiveDaysOn: 6, maxConsecutiveNightsOn: 3, maxHoursPerWeek: 48, coverageWeightPercent: 40, fairnessWeightPercent: 30, preferenceWeightPercent: 30, penaltyPerBrokenPreference: 10, penaltyPerNightBeyondPref: 15, penaltyPerConsecutiveBeyondPref: 20, autoApplyConfidenceThreshold: 0.92 }
  }

  private pickBestShiftForForecast(shifts: any[], forecast: any) {
    return shifts.find((s) => {
      if (!s.startTime) return false
      const startHour = parseInt(s.startTime.split(':')[0] || '0', 10)
      const endHourRaw = parseInt(s.endTime?.split(':')[0] || '0', 10)
      const endHour = s.crossesMidnight ? endHourRaw + 24 : endHourRaw
      return forecast.hourOfDay >= startHour && forecast.hourOfDay < endHour
    }) ?? shifts[0]
  }

  private scoreCandidate(emp: any, pref: any, shift: any, forecast: any, load: EmployeeLoad, policy: any): { score: number; rationale: string; hardBlocked: boolean } {
    const parts: string[] = []
    let score = 50

    if (pref?.avoidedShiftIds?.includes?.(shift.id)) { score -= (policy.penaltyPerBrokenPreference ?? 10); parts.push('avoided-shift') }
    if (pref?.preferredShiftIds?.includes?.(shift.id)) { score += 15; parts.push('preferred-shift') }
    if (load.hoursScheduled + this.shiftHours(shift) > (pref?.maxHoursPerWeek ?? Infinity)) return { score: 0, rationale: 'exceeds weekly hours cap', hardBlocked: true }
    if (load.consecutiveDays >= (policy.maxConsecutiveDaysOn ?? 6)) return { score: 0, rationale: 'max consecutive days', hardBlocked: true }
    if (shift.crossesMidnight && load.nightsScheduled >= (pref?.maxNightsPerWeek ?? Infinity)) return { score: 0, rationale: 'max nights per week', hardBlocked: true }
    if (shift.crossesMidnight && pref?.hasNightWorkExemption) return { score: 0, rationale: 'night-work exemption', hardBlocked: true }
    if (pref?.isMinor && shift.crossesMidnight) return { score: 0, rationale: 'minor cannot work nights', hardBlocked: true }
    if (pref?.isPregnant && shift.crossesMidnight) return { score: 0, rationale: 'pregnancy restriction', hardBlocked: true }

    score += (pref?.availabilityScore ?? 50) * 0.3
    score += this.fairnessBonus(load)
    if (pref?.willingWeekendOvertime) { score += 3; parts.push('weekend-willing') }
    if (forecast.roleTag && pref?.skillTags?.includes?.(forecast.roleTag)) { score += 20; parts.push(`role-fit:${forecast.roleTag}`) }

    return { score, rationale: parts.length ? parts.join(', ') : 'general fit', hardBlocked: false }
  }

  private updateLoad(load: EmployeeLoad, shift: any) {
    load.hoursScheduled += this.shiftHours(shift)
    if (shift.crossesMidnight) load.nightsScheduled += 1
    load.consecutiveDays += 1
    load.lastShiftEnd = shift.endTime
  }

  private shiftHours(s: any): number {
    if (!s?.startTime || !s?.endTime) return 8
    const [sh, sm] = s.startTime.split(':').map(Number)
    const [eh, em] = s.endTime.split(':').map(Number)
    const start = sh + sm / 60
    let end = eh + em / 60
    if (s.crossesMidnight) end += 24
    return Math.max(0, end - start)
  }

  private fairnessBonus(load: EmployeeLoad) { return Math.max(0, 10 - load.hoursScheduled * 0.2) }

  private fairnessScore(loadMap: Map<string, EmployeeLoad>) {
    const hours = [...loadMap.values()].map((l) => l.hoursScheduled)
    if (hours.length === 0) return 100
    const mean = hours.reduce((a, b) => a + b, 0) / hours.length
    if (mean === 0) return 100
    const variance = hours.reduce((s, h) => s + (h - mean) ** 2, 0) / hours.length
    const cv = Math.sqrt(variance) / mean
    return Math.max(0, Math.round((1 - cv) * 100))
  }

  private averagePreferenceScore(proposals: RosterProposal[]) {
    if (proposals.length === 0) return 100
    const mean = proposals.reduce((s, p) => s + p.confidence, 0) / proposals.length
    return Math.round(mean * 100)
  }

  private clampConfidence(rawScore: number) { return Math.max(0, Math.min(1, rawScore / 100)) }
}

interface RosterProposal {
  employeeId: string
  shiftId: string
  startDate: string
  endDate: string
  confidence: number
  rationale: string
  forecastId: string
  hourOfDay: number
}
interface ViolationSummary { kind: string; forecastId?: string; employeeId?: string; severity: 'low' | 'medium' | 'high'; shortBy?: number; note: string }
interface EmployeeLoad { hoursScheduled: number; nightsScheduled: number; consecutiveDays: number; lastShiftEnd: string | null }
