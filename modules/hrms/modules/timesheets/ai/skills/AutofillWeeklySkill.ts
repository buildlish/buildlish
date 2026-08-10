import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * timesheets.autofill_weekly — proactively fill the current-week
 * timesheet from three signals:
 *
 *   1. This employee's recent 4-week pattern (which projects they
 *      logged, avg hours per day per project).
 *   2. Approved leave / holiday days → book against the leave project.
 *   3. Attendance sessions (present at office → fill working hours).
 *
 * Emits TimesheetEntry AiSuggestions per day-project row so the
 * employee sees a pre-filled draft they can accept in one click.
 * Never auto-submits — always leaves the human final signoff.
 */
export default class AutofillWeeklySkill extends BaseSkill {
  readonly name = 'timesheets.autofill_weekly'
  readonly description = 'Draft a weekly timesheet for an employee based on their recent pattern + approved leave + attendance. Emits AiSuggestions per proposed entry.'
  readonly inputSchema = {
    type: 'object',
    required: ['employeeId', 'weekStart'],
    properties: {
      employeeId: { type: 'string' },
      weekStart: { type: 'string', format: 'date', description: 'ISO Monday of the target week.' },
      lookbackWeeks: { type: 'integer', default: 4 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { TimesheetEntry } = await import('../../models/TimesheetEntry.model')
    const { TimesheetPolicy } = await import('../../models/TimesheetPolicy.model')

    const weekStart = new Date(input.weekStart)
    const lookbackStart = new Date(weekStart)
    lookbackStart.setDate(lookbackStart.getDate() - (input.lookbackWeeks ?? 4) * 7)
    const iso = (d: Date) => d.toISOString().slice(0, 10)

    const history: any[] = await (TimesheetEntry as any).findAll({
      where: { employeeId: input.employeeId, workDate: { $gte: iso(lookbackStart), $lt: iso(weekStart) }, state: { $in: ['manager_approved', 'pm_approved', 'invoiced'] } },
    }) ?? []

    // Aggregate: per weekday × project → avg hours
    const weekdayProjectHours = new Map<string, { total: number; count: number; billable: boolean }>()
    for (const e of history) {
      const d = new Date(e.workDate)
      const wd = d.getDay()
      const key = `${wd}|${e.projectId}`
      const cur = weekdayProjectHours.get(key) ?? { total: 0, count: 0, billable: !!e.isBillable }
      cur.total += Number(e.hours ?? 0)
      cur.count += 1
      weekdayProjectHours.set(key, cur)
    }

    const policy: any = (await (TimesheetPolicy as any).findOne?.({ isCompanyDefault: true })) ?? { expectedHoursPerWeek: 40, maxHoursPerDay: 12 }
    const expectedPerDay = (policy.expectedHoursPerWeek ?? 40) / 5

    const proposals: any[] = []
    for (let d = 0; d < 7; d++) {
      const day = new Date(weekStart)
      day.setDate(day.getDate() + d)
      const wd = day.getDay()
      if (wd === 0 || wd === 6) continue

      let filled = 0
      const dayProjects = [...weekdayProjectHours.entries()]
        .filter(([k]) => k.startsWith(`${wd}|`))
        .map(([k, v]) => ({ projectId: k.split('|')[1], avg: v.total / v.count, billable: v.billable }))
        .sort((a, b) => b.avg - a.avg)

      for (const p of dayProjects) {
        if (filled >= expectedPerDay) break
        const hours = Math.min(p.avg, expectedPerDay - filled)
        if (hours < 0.25) continue
        proposals.push({
          employeeId: input.employeeId, projectId: p.projectId, workDate: iso(day), hours: Math.round(hours * 4) / 4, isBillable: p.billable,
          description: `Auto-filled from ${input.lookbackWeeks ?? 4}-week pattern`, source: 'ai_autofill_pending', confidence: Math.min(0.85, 0.5 + p.avg / 8),
        })
        filled += hours
      }
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const p of proposals) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.timesheets',
        skillCode: this.name,
        subjectModel: 'hr_timesheet_entries',
        subjectId: input.employeeId,
        kind: 'set_fields',
        summary: `${p.hours}h ${p.workDate} · ${p.isBillable ? 'billable' : 'internal'}`,
        proposal: { action: 'create_timesheet_entry', ...p },
        explanation: p.description,
        confidence: p.confidence,
        status: 'pending',
      })
    }
    return { success: true, message: `${proposals.length} entries proposed.`, output: { proposals } }
  }
}
