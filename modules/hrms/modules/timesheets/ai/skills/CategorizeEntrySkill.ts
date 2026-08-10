import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * timesheets.categorize_entry — given a free-text description, propose
 * (projectId, taskId, isBillable) using this employee's recent history
 * of similar descriptions. Fully deterministic: nearest-neighbour over
 * bag-of-words. When history is thin, the assistant LLM can override
 * by calling this skill and interpreting the returned candidates.
 */
export default class CategorizeEntrySkill extends BaseSkill {
  readonly name = 'timesheets.categorize_entry'
  readonly description = 'Suggest project + task + billable flag for a free-text description, based on employee\'s recent similar entries.'
  readonly inputSchema = {
    type: 'object',
    required: ['employeeId', 'description'],
    properties: {
      employeeId: { type: 'string' },
      description: { type: 'string' },
      topN: { type: 'integer', default: 3 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { TimesheetEntry } = await import('../../models/TimesheetEntry.model')

    const history: any[] = await (TimesheetEntry as any).findAll({
      where: { employeeId: input.employeeId, state: { $in: ['manager_approved', 'pm_approved', 'invoiced'] } },
    }) ?? []

    if (history.length === 0) return { success: true, message: 'no history', output: { candidates: [] } }

    const tokens = (s: string) => (s ?? '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    const q = new Set(tokens(input.description))
    const score = (desc: string) => {
      const t = new Set(tokens(desc))
      let overlap = 0
      for (const w of q) if (t.has(w)) overlap++
      const union = new Set([...q, ...t]).size
      return union === 0 ? 0 : overlap / union
    }

    const scored = history.map((e) => ({ e, sim: score(e.description ?? '') })).filter((s) => s.sim > 0).sort((a, b) => b.sim - a.sim)
    const bucket = new Map<string, { count: number; sim: number; projectId: string; taskId: string | null; isBillable: boolean }>()
    for (const s of scored.slice(0, 30)) {
      const key = `${s.e.projectId}|${s.e.taskId ?? ''}`
      const cur = bucket.get(key) ?? { count: 0, sim: 0, projectId: s.e.projectId, taskId: s.e.taskId ?? null, isBillable: !!s.e.isBillable }
      cur.count += 1
      cur.sim += s.sim
      bucket.set(key, cur)
    }
    const candidates = [...bucket.values()].map((v) => ({ ...v, avgSim: v.sim / v.count })).sort((a, b) => b.avgSim - a.avgSim).slice(0, input.topN ?? 3)

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const c of candidates) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.timesheets',
        skillCode: this.name,
        subjectModel: 'hr_timesheet_entries',
        subjectId: input.employeeId,
        kind: 'categorize',
        summary: `Categorize as project ${c.projectId}${c.taskId ? ` / task ${c.taskId}` : ''}`,
        proposal: { projectId: c.projectId, taskId: c.taskId, isBillable: c.isBillable },
        explanation: `Matched ${c.count} historical entries with avg similarity ${Math.round(c.avgSim * 100)}%.`,
        confidence: Math.min(0.95, c.avgSim),
        status: 'pending',
      })
    }
    return { success: true, message: `${candidates.length} candidate(s).`, output: { candidates } }
  }
}
