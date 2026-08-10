import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * analytics.detect_kpi_anomaly — scan the latest snapshot of every
 * (KPI, scope) combination and flag anomalies vs the trailing
 * baseline. Uses a simple z-score over the trailing window.
 *
 * Marks the affected `HrKpiSnapshot.aiAnomalyFlag = true` so the
 * dashboards can surface a red pip, and emits an AiSuggestion so the
 * on-call HR ops person is told without having to look.
 */
export default class DetectKpiAnomalySkill extends BaseSkill {
  readonly name = 'analytics.detect_kpi_anomaly'
  readonly description = 'Detect KPI anomalies vs a trailing baseline; mark the latest snapshot and emit AiSuggestions.'
  readonly inputSchema = {
    type: 'object',
    properties: {
      trailingDays: { type: 'integer', default: 90 },
      zThreshold: { type: 'number', default: 2.5 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { HrKpiSnapshot } = await import('../../models/HrKpiSnapshot.model')

    const start = new Date()
    start.setDate(start.getDate() - (input.trailingDays ?? 90))
    const iso = (d: Date) => d.toISOString().slice(0, 10)

    const snaps: any[] = await (HrKpiSnapshot as any).findAll({ where: { snapshotDate: { $gte: iso(start) } } }) ?? []
    const groups = new Map<string, any[]>()
    for (const s of snaps) {
      const k = `${s.kpiCode}|${s.scopeKind}|${s.scopeId ?? ''}`
      const arr = groups.get(k) ?? []
      arr.push(s)
      groups.set(k, arr)
    }

    const anomalies: any[] = []
    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const [k, arr] of groups) {
      if (arr.length < 8) continue
      arr.sort((a, b) => new Date(a.snapshotDate).getTime() - new Date(b.snapshotDate).getTime())
      const values = arr.map((s) => Number(s.value))
      const latest = arr[arr.length - 1]
      const baseline = values.slice(0, -1)
      const mean = baseline.reduce((a, b) => a + b, 0) / baseline.length
      const variance = baseline.reduce((s, v) => s + (v - mean) ** 2, 0) / baseline.length
      const std = Math.sqrt(variance)
      if (std === 0) continue
      const z = (Number(latest.value) - mean) / std
      if (Math.abs(z) >= (input.zThreshold ?? 2.5)) {
        anomalies.push({ key: k, snapshotId: latest.id, kpiCode: latest.kpiCode, scopeLabel: latest.scopeLabel, z })
        await (HrKpiSnapshot as any).update?.(latest.id, { aiAnomalyFlag: true, aiAnomalyZScore: z })
        await (AiSuggestion as any).create({
          runId: ctx.runId,
          agentCode: 'hrms.analytics',
          skillCode: this.name,
          subjectModel: 'hr_kpi_snapshots',
          subjectId: latest.id,
          kind: 'classify',
          summary: `Anomaly: ${latest.kpiCode} in ${latest.scopeLabel ?? latest.scopeKind} (z=${z.toFixed(2)})`,
          proposal: { aiAnomalyFlag: true, followUpSkill: 'analytics.narrate_kpi_change', followUpArgs: { kpiCode: latest.kpiCode, scopeKind: latest.scopeKind, scopeId: latest.scopeId } },
          explanation: `Latest ${latest.value} vs trailing mean ${mean.toFixed(2)} (σ ${std.toFixed(2)}).`,
          confidence: Math.min(0.99, 0.7 + Math.abs(z) / 10),
          status: 'pending',
        })
      }
    }
    return { success: true, message: `${anomalies.length} anomaly/anomalies flagged`, output: { anomalies } }
  }
}
