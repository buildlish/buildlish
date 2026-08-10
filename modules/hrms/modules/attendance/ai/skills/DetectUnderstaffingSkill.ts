import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * attendance.detect_understaffing — proactively scan the upcoming N
 * days for coverage gaps and emit AiSuggestions on each shortage.
 *
 * Compares each ScheduleForecast row against published ShiftRoster
 * rows overlapping that slot. Where roster_headcount <
 * forecast.requiredHeadcount, we emit a suggestion. The suggestion
 * payload includes a fix candidate: "call attendance.recommend_roster
 * for {branchId, date}" so the manager can one-click resolve.
 *
 * Runs on a cron in real deployments — proactive alerting, not
 * reactive fire-fighting.
 */
export default class DetectUnderstaffingSkill extends BaseSkill {
  readonly name = 'attendance.detect_understaffing'
  readonly description = 'Scan upcoming shifts for branches and flag coverage shortfalls where scheduled headcount is below forecast demand. Emits AiSuggestions on the affected ScheduleForecast rows.'
  readonly inputSchema = {
    type: 'object',
    properties: {
      branchId: { type: 'string', description: 'Restrict scan to one branch (omit = all).' },
      lookaheadDays: { type: 'integer', default: 14 },
      thresholdPercent: { type: 'integer', default: 100, description: 'Alert when scheduled/required < this %. 100 = alert on any shortfall.' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { ScheduleForecast } = await import('../../models/ScheduleForecast.model')
    const { ShiftRoster } = await import('../../models/ShiftRoster.model')

    const from = new Date()
    const to = new Date()
    to.setDate(to.getDate() + (input.lookaheadDays ?? 14))
    const iso = (d: Date) => d.toISOString().slice(0, 10)

    const where: any = { forecastDate: { $between: [iso(from), iso(to)] } }
    if (input.branchId) where.branchId = input.branchId

    const forecasts: any[] = await (ScheduleForecast as any).findAll({ where }) ?? []
    const rosters: any[] = await (ShiftRoster as any).findAll({
      where: { state: 'published', startDate: { $lte: iso(to) }, $or: [{ endDate: null }, { endDate: { $gte: iso(from) } }] },
    }) ?? []

    const rosterCountByKey = new Map<string, number>()
    for (const r of rosters) {
      const key = `${r.employeeId}|${r.startDate}`
      rosterCountByKey.set(r.startDate, (rosterCountByKey.get(r.startDate) ?? 0) + 1)
    }

    const gaps: any[] = []
    for (const f of forecasts) {
      const scheduled = rosterCountByKey.get(f.forecastDate) ?? 0
      const required = f.requiredHeadcount ?? 1
      const pct = required === 0 ? 100 : Math.round((scheduled / required) * 100)
      if (pct < (input.thresholdPercent ?? 100)) {
        gaps.push({
          forecastId: f.id, branchId: f.branchId, date: f.forecastDate,
          hourOfDay: f.hourOfDay, roleTag: f.roleTag,
          shortBy: Math.max(0, required - scheduled),
          scheduled, required, coveragePercent: pct,
        })
      }
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const g of gaps) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.attendance',
        skillCode: this.name,
        subjectModel: 'hr_schedule_forecasts',
        subjectId: g.forecastId,
        kind: 'suggest_action',
        summary: `${g.shortBy}× short on ${g.date} h${g.hourOfDay}`,
        proposal: { action: 'call_skill', skill: 'attendance.recommend_roster', args: { branchId: g.branchId, periodStart: g.date, periodEnd: g.date } },
        explanation: `Forecast wants ${g.required}, only ${g.scheduled} rostered (${g.coveragePercent}%). Auto-scheduler can propose fills — accept to run.`,
        confidence: 0.9,
        status: 'pending',
      })
    }

    return {
      success: true,
      message: `${gaps.length} coverage gap(s) detected in the next ${input.lookaheadDays ?? 14} days.`,
      output: { gaps, gapCount: gaps.length },
    }
  }
}
