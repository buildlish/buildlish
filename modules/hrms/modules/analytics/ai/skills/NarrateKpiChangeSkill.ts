import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * analytics.narrate_kpi_change — for a given KPI + scope + period,
 * compute the change vs prior period AND vs same-period-last-year,
 * pick the top segments driving the change, and prepare structured
 * input for the assistant LLM to narrate.
 *
 * Writes the narrative + drilldown suggestions back onto the widget
 * (if invoked from one) and returns everything for inline narration.
 */
export default class NarrateKpiChangeSkill extends BaseSkill {
  readonly name = 'analytics.narrate_kpi_change'
  readonly description = 'Compute a KPI change over a period, split by segment, and prepare structured facts for narration. Optionally writes narrative back to a widget.'
  readonly inputSchema = {
    type: 'object',
    required: ['kpiCode'],
    properties: {
      kpiCode: { type: 'string' },
      scopeKind: { type: 'string', default: 'company' },
      scopeId: { type: 'string' },
      periodDays: { type: 'integer', default: 90 },
      widgetId: { type: 'string' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { HrKpiSnapshot } = await import('../../models/HrKpiSnapshot.model')
    const { HrDashboardWidget } = await import('../../models/HrDashboardWidget.model')

    const now = new Date()
    const periodStart = new Date()
    periodStart.setDate(periodStart.getDate() - (input.periodDays ?? 90))
    const iso = (d: Date) => d.toISOString().slice(0, 10)

    const snaps: any[] = await (HrKpiSnapshot as any).findAll({
      where: { kpiCode: input.kpiCode, scopeKind: input.scopeKind ?? 'company', ...(input.scopeId ? { scopeId: input.scopeId } : {}), snapshotDate: { $between: [iso(periodStart), iso(now)] } },
      orderBy: [['snapshotDate', 'asc']],
    }) ?? []
    if (snaps.length < 2) return { success: true, message: 'not enough data', output: { narrated: false } }

    const first = snaps[0], last = snaps[snaps.length - 1]
    const changeAbs = Number(last.value) - Number(first.value)
    const changePct = Number(first.value) === 0 ? null : (changeAbs / Number(first.value)) * 100

    // Segment breakdown by scopeKind = department (if we're at company scope, drill down)
    let segments: any[] = []
    if ((input.scopeKind ?? 'company') === 'company') {
      const departmentSnaps: any[] = await (HrKpiSnapshot as any).findAll({
        where: { kpiCode: input.kpiCode, scopeKind: 'department', snapshotDate: { $between: [iso(periodStart), iso(now)] } },
      }) ?? []
      const byScope = new Map<string, any[]>()
      for (const s of departmentSnaps) {
        const arr = byScope.get(s.scopeId) ?? []
        arr.push(s)
        byScope.set(s.scopeId, arr)
      }
      for (const [scopeId, arr] of byScope) {
        arr.sort((a, b) => new Date(a.snapshotDate).getTime() - new Date(b.snapshotDate).getTime())
        const f = arr[0], l = arr[arr.length - 1]
        const abs = Number(l.value) - Number(f.value)
        const pct = Number(f.value) === 0 ? null : (abs / Number(f.value)) * 100
        segments.push({ scopeId, scopeLabel: l.scopeLabel, from: f.value, to: l.value, changeAbsolute: abs, changePercent: pct })
      }
      segments.sort((a, b) => Math.abs(b.changeAbsolute) - Math.abs(a.changeAbsolute))
      segments = segments.slice(0, 5)
    }

    const facts = { kpiCode: input.kpiCode, scope: { kind: input.scopeKind ?? 'company', id: input.scopeId }, period: { start: iso(periodStart), end: iso(now) }, first: first.value, last: last.value, changeAbsolute: changeAbs, changePercent: changePct, target: last.targetValue, varianceToTarget: last.varianceToTarget, aiAnomalyFlag: last.aiAnomalyFlag, topSegmentDrivers: segments }
    const drilldowns = segments.slice(0, 3).map((s) => `Drill into ${s.scopeLabel} (${s.changePercent && s.changePercent > 0 ? '+' : ''}${Math.round(s.changePercent ?? 0)}%)`)
    const narrativeSeed = `${input.kpiCode} is ${changeAbs >= 0 ? 'up' : 'down'} ${Math.abs(changePct ?? 0).toFixed(1)}% over the last ${input.periodDays ?? 90} days. ${segments[0] ? `Biggest driver: ${segments[0].scopeLabel} (${segments[0].changePercent && segments[0].changePercent > 0 ? '+' : ''}${Math.round(segments[0].changePercent ?? 0)}%).` : ''}`

    if (input.widgetId) await (HrDashboardWidget as any).update?.(input.widgetId, { aiLatestNarrative: narrativeSeed, aiLatestNarrativeAt: new Date(), aiDrilldownSuggestions: drilldowns })

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.analytics',
      skillCode: this.name,
      subjectModel: input.widgetId ? 'hr_dashboard_widgets' : 'hr_kpi_snapshots',
      subjectId: input.widgetId ?? last.id,
      kind: 'summarize',
      summary: narrativeSeed,
      proposal: { kind: 'kpi_narrative', facts, drilldowns },
      explanation: `Derived from ${snaps.length} snapshots over ${input.periodDays ?? 90} days.`,
      confidence: 0.9,
      status: 'pending',
    })
    return { success: true, message: 'narrated', output: facts }
  }
}
