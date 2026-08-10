/**
 * Retention signal evaluator.
 *
 * Walks the active signal catalog and, for each signal, runs a
 * concrete predicate against the relevant source table. The
 * `signalKind` enum is the dispatch key — each kind has bespoke
 * logic appropriate to its source.
 *
 * Defensive by design: any missing model/table/field on a single
 * signal is silently skipped (returns triggered=false) so a partially
 * deployed environment still produces a usable score from whatever
 * data IS available.
 *
 * Returns: { triggered, value?, observedAt?, contextLabel? }
 */
import { ModelRegistry, logger } from '@buildlish/core'

export interface SignalContext {
  employeeId: string
  employee: any
  asOf: Date
}

export interface SignalEvaluation {
  triggered: boolean
  observedValue?: number | string | null
  observedAt?: Date | null
  contextLabel?: string
  detail?: any
}

const daysAgo = (d: Date, days: number): Date => new Date(d.getTime() - days * 86400000)

const safeFindAll = async (tableName: string, query: any): Promise<any[]> => {
  try {
    const Model: any = ModelRegistry.getAllModels().get(tableName)
    if (!Model) return []
    return await Model.findAll(query) || []
  } catch (e: any) {
    return []
  }
}

const safeFindOne = async (tableName: string, query: any): Promise<any | null> => {
  const rows = await safeFindAll(tableName, { ...query, limit: 1 })
  return rows[0] || null
}

const countConsecutive = (rows: any[], predicate: (r: any) => boolean): number => {
  let streak = 0
  for (const r of rows) {
    if (predicate(r)) streak++
    else break
  }
  return streak
}

/**
 * The dispatch table. Each entry is a tiny function that knows how
 * to evaluate one named signal kind.
 */
const EVALUATORS: Record<string, (s: any, ctx: SignalContext) => Promise<SignalEvaluation>> = {

  // ─── Compensation ────────────────────────────────────────────────
  no_salary_increase_window: async (s, ctx) => {
    const windowDays = s.windowDays || 540
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const latest = await safeFindOne('hr_salary_revisions', {
      where: { employeeId: ctx.employeeId, revisionType: { $in: ['annual_increment', 'mid_year', 'promotion', 'market_adjustment'] } } as any,
      orderBy: { effectiveDate: 'desc' },
    })
    if (!latest) {
      return { triggered: !!ctx.employee.hireDate && new Date(ctx.employee.hireDate) < cutoff,
               contextLabel: 'No salary revision on record' }
    }
    const isOld = new Date(latest.effectiveDate) < cutoff
    return {
      triggered: isOld,
      observedAt: new Date(latest.effectiveDate),
      contextLabel: isOld ? `Last increase ${Math.floor((ctx.asOf.getTime() - new Date(latest.effectiveDate).getTime()) / 86400000)} days ago` : undefined,
    }
  },

  comp_below_band: async (_s, ctx) => {
    const rev = await safeFindOne('hr_salary_revisions', {
      where: { employeeId: ctx.employeeId, state: 'effective' } as any,
      orderBy: { effectiveDate: 'desc' },
    })
    if (!rev || !ctx.employee.payGradeId) return { triggered: false }
    const band = await safeFindOne('hr_salary_bands', {
      where: { payGradeId: ctx.employee.payGradeId, isActive: true } as any,
    })
    if (!band || !band.baseMin) return { triggered: false }
    const below = Number(rev.newBase || 0) < Number(band.baseMin)
    return {
      triggered: below,
      observedValue: Number(rev.newBase || 0),
      contextLabel: below ? `Base ${rev.newBase} < band min ${band.baseMin}` : undefined,
    }
  },

  comparatio_low: async (s, ctx) => {
    const threshold = Number(s.thresholdValue || 0.85)
    const rev = await safeFindOne('hr_salary_revisions', {
      where: { employeeId: ctx.employeeId, state: 'effective' } as any,
      orderBy: { effectiveDate: 'desc' },
    })
    if (!rev || rev.bandComparatio == null) return { triggered: false }
    const cr = Number(rev.bandComparatio)
    return {
      triggered: cr < threshold,
      observedValue: cr,
      contextLabel: `Comparatio ${cr.toFixed(2)} < ${threshold}`,
    }
  },

  no_equity_refresh_window: async (s, ctx) => {
    const windowDays = s.windowDays || 730
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const grants = await safeFindAll('hr_equity_grants', {
      where: { employeeId: ctx.employeeId } as any,
      orderBy: { grantDate: 'desc' },
      limit: 50,
    })
    if (grants.length === 0) return { triggered: false }
    const latest = grants[0]
    const isOld = new Date(latest.grantDate) < cutoff
    return {
      triggered: isOld,
      observedAt: new Date(latest.grantDate),
    }
  },

  // ─── Manager relationship ────────────────────────────────────────
  manager_change_recent: async (s, ctx) => {
    const windowDays = s.windowDays || 180
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const events = await safeFindAll('hr_employee_change_events', {
      where: {
        employeeId: ctx.employeeId,
        eventType: { $in: ['manager_change', 'transfer'] },
      } as any,
      orderBy: { effectiveDate: 'desc' },
      limit: 20,
    })
    const recent = events.find((e: any) => new Date(e.effectiveDate) >= cutoff)
    return {
      triggered: !!recent,
      observedAt: recent ? new Date(recent.effectiveDate) : null,
    }
  },

  multiple_manager_changes: async (s, ctx) => {
    const windowDays = s.windowDays || 365
    const threshold = Number(s.thresholdValue || 2)
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const events = await safeFindAll('hr_employee_change_events', {
      where: {
        employeeId: ctx.employeeId,
        eventType: { $in: ['manager_change', 'transfer'] },
      } as any,
      orderBy: { effectiveDate: 'desc' },
      limit: 50,
    })
    const recentCount = events.filter((e: any) => new Date(e.effectiveDate) >= cutoff).length
    return {
      triggered: recentCount >= threshold,
      observedValue: recentCount,
    }
  },

  skipped_one_on_ones: async (s, ctx) => {
    const windowDays = s.windowDays || 56
    const threshold = Number(s.thresholdValue || 3)
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const ones = await safeFindAll('hr_one_on_ones', {
      where: {
        employeeId: ctx.employeeId,
        state: { $in: ['cancelled', 'no_show'] },
      } as any,
      orderBy: { scheduledAt: 'desc' },
      limit: 50,
    })
    const recentCount = ones.filter((o: any) => new Date(o.scheduledAt) >= cutoff).length
    return {
      triggered: recentCount >= threshold,
      observedValue: recentCount,
    }
  },

  // ─── Engagement ──────────────────────────────────────────────────
  engagement_drop: async (s, ctx) => {
    const threshold = Number(s.thresholdValue || -10)
    const scores = await safeFindAll('hr_engagement_scores', {
      where: { employeeId: ctx.employeeId } as any,
      orderBy: { createdAt: 'desc' },
      limit: 5,
    })
    if (scores.length < 2) return { triggered: false }
    const [latest, previous] = scores
    if (latest.overallScore == null || previous.overallScore == null) return { triggered: false }
    const delta = Number(latest.overallScore) - Number(previous.overallScore)
    return {
      triggered: delta <= threshold,
      observedValue: delta,
    }
  },

  enps_detractor: async (_s, ctx) => {
    const latest = await safeFindOne('hr_survey_responses', {
      where: { employeeId: ctx.employeeId, state: 'submitted', enpsCategory: 'detractor' } as any,
      orderBy: { submittedAt: 'desc' },
    })
    return {
      triggered: !!latest,
      observedAt: latest ? new Date(latest.submittedAt) : null,
    }
  },

  low_engagement_score: async (_s, ctx) => {
    const latest = await safeFindOne('hr_engagement_scores', {
      where: { employeeId: ctx.employeeId, isLatest: true } as any,
    })
    if (!latest) return { triggered: false }
    const lowBand = ['at_risk', 'disengaged'].includes(latest.band)
    return {
      triggered: lowBand,
      observedValue: latest.overallScore,
      contextLabel: lowBand ? `Band: ${latest.band}` : undefined,
    }
  },

  low_mood_streak: async (s, ctx) => {
    const threshold = Number(s.thresholdValue || 3)
    const checkins = await safeFindAll('hr_weekly_checkins', {
      where: { employeeId: ctx.employeeId, state: { $in: ['submitted', 'manager_reviewed', 'discussed_in_1_1'] } } as any,
      orderBy: { weekStartDate: 'desc' },
      limit: 10,
    })
    const streak = countConsecutive(checkins, c => ['rough', 'meh', 'overwhelmed'].includes(c.moodLabel))
    return {
      triggered: streak >= threshold,
      observedValue: streak,
    }
  },

  high_workload_streak: async (s, ctx) => {
    const threshold = Number(s.thresholdValue || 4)
    const checkins = await safeFindAll('hr_weekly_checkins', {
      where: { employeeId: ctx.employeeId, state: { $in: ['submitted', 'manager_reviewed', 'discussed_in_1_1'] } } as any,
      orderBy: { weekStartDate: 'desc' },
      limit: 10,
    })
    const streak = countConsecutive(checkins, c => c.workloadLevel === 'overloaded')
    return {
      triggered: streak >= threshold,
      observedValue: streak,
    }
  },

  employee_flight_risk_self_reported: async (_s, ctx) => {
    const latest = await safeFindOne('hr_career_conversations', {
      where: { employeeId: ctx.employeeId, state: 'completed' } as any,
      orderBy: { conversationDate: 'desc' },
    })
    if (!latest) return { triggered: false }
    const high = ['high', 'imminent'].includes(latest.employeeReportedFlightRisk)
    return {
      triggered: high,
      observedValue: latest.employeeReportedFlightRisk,
      observedAt: new Date(latest.conversationDate),
    }
  },

  manager_flight_risk_reported: async (_s, ctx) => {
    const latest = await safeFindOne('hr_career_conversations', {
      where: { employeeId: ctx.employeeId, state: 'completed' } as any,
      orderBy: { conversationDate: 'desc' },
    })
    if (!latest) return { triggered: false }
    const high = ['high', 'imminent'].includes(latest.managerReportedFlightRisk)
    return {
      triggered: high,
      observedValue: latest.managerReportedFlightRisk,
      observedAt: new Date(latest.conversationDate),
    }
  },

  // ─── Career growth ───────────────────────────────────────────────
  no_promotion_in_window: async (s, ctx) => {
    const windowDays = s.windowDays || 1095
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const promos = await safeFindAll('hr_employee_promotions', {
      where: { employeeId: ctx.employeeId, state: { $in: ['effective', 'communicated', 'approved'] } } as any,
      orderBy: { effectiveDate: 'desc' },
      limit: 5,
    })
    const hasRecent = promos.some((p: any) => new Date(p.effectiveDate) >= cutoff)
    const tenureDays = ctx.employee.hireDate
      ? Math.floor((ctx.asOf.getTime() - new Date(ctx.employee.hireDate).getTime()) / 86400000)
      : 0
    return { triggered: !hasRecent && tenureDays > windowDays }
  },

  no_career_conversation: async (s, ctx) => {
    const windowDays = s.windowDays || 365
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const latest = await safeFindOne('hr_career_conversations', {
      where: { employeeId: ctx.employeeId, state: 'completed' } as any,
      orderBy: { conversationDate: 'desc' },
    })
    if (!latest) return { triggered: true, contextLabel: 'No career conversation on record' }
    return { triggered: new Date(latest.conversationDate) < cutoff }
  },

  // ─── Performance / lifecycle ─────────────────────────────────────
  appraisal_rating_drop: async (_s, ctx) => {
    const appraisals = await safeFindAll('hr_appraisals', {
      where: { employeeId: ctx.employeeId, state: { $in: ['shared', 'acknowledged', 'closed'] } } as any,
      orderBy: { createdAt: 'desc' },
      limit: 3,
    })
    if (appraisals.length < 2) return { triggered: false }
    const [latest, previous] = appraisals
    if (latest.finalRating == null || previous.finalRating == null) return { triggered: false }
    const dropped = Number(latest.finalRating) < Number(previous.finalRating)
    return {
      triggered: dropped,
      observedValue: Number(latest.finalRating) - Number(previous.finalRating),
    }
  },

  pip_active: async (_s, ctx) => {
    const pip = await safeFindOne('hr_performance_improvement_plans', {
      where: { employeeId: ctx.employeeId, state: { $in: ['active', 'in_mid_review', 'in_final_review', 'extended'] } } as any,
    })
    return { triggered: !!pip }
  },

  critical_skill_no_successor: async (_s, ctx) => {
    const plan = await safeFindOne('hr_succession_plans', {
      where: { incumbentEmployeeId: ctx.employeeId, isCriticalRole: true } as any,
    })
    if (!plan) return { triggered: false }
    const noBench = ['no_bench', 'critical_gap'].includes(plan.benchHealth)
    return { triggered: noBench, contextLabel: noBench ? `Bench: ${plan.benchHealth}` : undefined }
  },

  // ─── Recognition + culture ───────────────────────────────────────
  no_kudos_window: async (s, ctx) => {
    const windowDays = s.windowDays || 180
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const latest = await safeFindOne('hr_kudos', {
      where: { toEmployeeId: ctx.employeeId, state: 'posted' } as any,
      orderBy: { createdAt: 'desc' },
    })
    return { triggered: !latest || new Date(latest.createdAt) < cutoff }
  },

  grievance_active: async (_s, ctx) => {
    const grievance = await safeFindOne('hr_employee_grievances', {
      where: {
        raisedByEmployeeId: ctx.employeeId,
        state: { $in: ['submitted', 'acknowledged', 'investigating', 'resolution_proposed', 'escalated', 'reopened'] },
      } as any,
    })
    return { triggered: !!grievance }
  },

  // ─── Attendance / tenure ─────────────────────────────────────────
  overtime_streak: async (s, ctx) => {
    const windowDays = s.windowDays || 56
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const reqs = await safeFindAll('hr_attendance_requests', {
      where: { employeeId: ctx.employeeId, isOvertimeRequest: true, state: 'applied' } as any,
      orderBy: { workDate: 'desc' },
      limit: 50,
    })
    const recentCount = reqs.filter((r: any) => new Date(r.workDate) >= cutoff).length
    return { triggered: recentCount >= 8, observedValue: recentCount }
  },

  attendance_degradation: async (_s, ctx) => {
    const last30 = await safeFindAll('hr_attendances', {
      where: {
        employeeId: ctx.employeeId,
        workDate: { $gte: daysAgo(ctx.asOf, 30) },
      } as any,
      limit: 60,
    })
    const prior30 = await safeFindAll('hr_attendances', {
      where: {
        employeeId: ctx.employeeId,
        workDate: { $gte: daysAgo(ctx.asOf, 90), $lt: daysAgo(ctx.asOf, 30) },
      } as any,
      limit: 100,
    })
    if (last30.length < 5 || prior30.length < 10) return { triggered: false }
    const avg = (xs: any[]) => xs.reduce((a, b) => a + (Number(b.workedMinutes) || 0), 0) / xs.length
    const drop = avg(prior30) > 0 ? (avg(prior30) - avg(last30)) / avg(prior30) : 0
    return { triggered: drop >= 0.2, observedValue: drop }
  },

  leaves_above_norm: async (_s, ctx) => {
    const since = daysAgo(ctx.asOf, 180)
    const mine = await safeFindAll('hr_leave_requests', {
      where: { employeeId: ctx.employeeId, state: 'approved', dateFrom: { $gte: since } } as any,
      limit: 200,
    })
    const myDays = mine.reduce((a: number, b: any) => a + (Number(b.numberOfDays) || 0), 0)
    if (!ctx.employee.departmentId) return { triggered: false }
    const peer = await safeFindAll('hr_leave_requests', {
      where: { departmentId: ctx.employee.departmentId, state: 'approved', dateFrom: { $gte: since } } as any,
      limit: 5000,
    })
    if (peer.length < 10) return { triggered: false }
    const peerDays = peer.map((p: any) => Number(p.numberOfDays) || 0)
    const mean = peerDays.reduce((a: number, b: number) => a + b, 0) / peerDays.length
    const std = Math.sqrt(peerDays.reduce((a: number, b: number) => a + Math.pow(b - mean, 2), 0) / peerDays.length)
    return { triggered: myDays > (mean + std), observedValue: myDays }
  },

  tenure_milestone: async (_s, ctx) => {
    if (!ctx.employee.hireDate) return { triggered: false }
    const tenureYears = (ctx.asOf.getTime() - new Date(ctx.employee.hireDate).getTime()) / (365 * 86400000)
    const nearMilestone = [3, 5, 7, 10].some(m => Math.abs(tenureYears - m) < 0.25)
    return { triggered: nearMilestone, observedValue: tenureYears }
  },

  declined_letter: async (s, ctx) => {
    const windowDays = s.windowDays || 90
    const cutoff = daysAgo(ctx.asOf, windowDays)
    const declined = await safeFindOne('hr_appointment_letters', {
      where: { employeeId: ctx.employeeId, state: 'declined' } as any,
      orderBy: { employeeDeclinedAt: 'desc' },
    })
    if (!declined) return { triggered: false }
    return { triggered: new Date(declined.employeeDeclinedAt) >= cutoff }
  },

  composite_rule: async (_s, ctx) => {
    const box = await safeFindOne('hr_talent_review_boxes', {
      where: { employeeId: ctx.employeeId, isHipo: true } as any,
      orderBy: { createdAt: 'desc' },
    })
    if (!box) return { triggered: false }
    const score = await safeFindOne('hr_engagement_scores', {
      where: { employeeId: ctx.employeeId, isLatest: true } as any,
    })
    const lowEngagement = score && ['at_risk', 'disengaged'].includes(score.band)
    return { triggered: !!lowEngagement }
  },
}

/**
 * Evaluate ALL active signals for one employee and return a list of
 * triggered ones with the signal metadata + observed values, plus the
 * computed weighted score (-100..+100 scale where negative drags
 * retention down).
 */
export async function evaluateSignalsForEmployee(opts: {
  employeeId: string
  employee: any
  signals: any[]
  asOf?: Date
}): Promise<{
  triggered: Array<any>
  weightedImpact: number
  totalWeight: number
  driverImpacts: Record<string, number>
}> {
  const ctx: SignalContext = {
    employeeId: opts.employeeId,
    employee: opts.employee,
    asOf: opts.asOf || new Date(),
  }
  const triggered: any[] = []
  let totalWeight = 0
  let weightedImpact = 0
  const driverImpacts: Record<string, number> = {}

  for (const s of opts.signals) {
    const evaluator = EVALUATORS[s.signalKind]
    if (!evaluator) continue
    totalWeight += Number(s.weight || 0)

    let result: SignalEvaluation
    try {
      result = await evaluator(s, ctx)
    } catch (e: any) {
      logger.warn(`[hrms.retention] signal ${s.code} threw: ${e?.message}`)
      continue
    }

    if (!result.triggered) continue

    const severityMultiplier =
      s.severity === 'critical' ? 1.5 :
      s.severity === 'high' ? 1.0 :
      s.severity === 'medium' ? 0.6 :
      0.3
    const impact = -1 * Number(s.weight || 0) * severityMultiplier
    weightedImpact += impact
    if (s.signalCategory) {
      driverImpacts[s.signalCategory] = (driverImpacts[s.signalCategory] || 0) + impact
    }

    triggered.push({
      code: s.code,
      name: s.name,
      category: s.signalCategory,
      kind: s.signalKind,
      weight: Number(s.weight || 0),
      severity: s.severity,
      impact,
      observedValue: result.observedValue ?? null,
      observedAt: result.observedAt ?? null,
      contextLabel: result.contextLabel,
    })
  }

  return { triggered, weightedImpact, totalWeight, driverImpacts }
}
