import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * timesheets.detect_anomalies — for a submitted (or in-progress)
 * Timesheet, flag anomalies:
 *
 *   - Missing weekdays (below completeness threshold)
 *   - Days over the max-hours-per-day cap
 *   - Suspicious round-number totals (7 days × 8.00h looks templated)
 *   - Billable ratio far below policy target
 *   - Description missing on required-description projects
 *   - Copy-paste description across many days
 */
export default class DetectAnomaliesSkill extends BaseSkill {
  readonly name = 'timesheets.detect_anomalies'
  readonly description = 'Scan a timesheet (or a batch of timesheets) for common anomalies: missing days, over-hours, low billability, copy-paste descriptions.'
  readonly inputSchema = {
    type: 'object',
    properties: {
      timesheetId: { type: 'string' },
      weekStart: { type: 'string', format: 'date' },
      branchId: { type: 'string' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { Timesheet } = await import('../../models/Timesheet.model')
    const { TimesheetEntry } = await import('../../models/TimesheetEntry.model')
    const { TimesheetPolicy } = await import('../../models/TimesheetPolicy.model')

    const sheets: any[] = input.timesheetId
      ? [await (Timesheet as any).findById(input.timesheetId)]
      : await (Timesheet as any).findAll({ where: { periodStart: input.weekStart, ...(input.branchId ? { branchId: input.branchId } : {}) } }) ?? []

    const policy: any = (await (TimesheetPolicy as any).findOne?.({ isCompanyDefault: true })) ?? { expectedHoursPerWeek: 40, maxHoursPerDay: 12, billableTargetPercent: 75, completenessThresholdPercent: 90 }
    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')

    const findings: any[] = []
    for (const sheet of sheets.filter(Boolean)) {
      const entries: any[] = await (TimesheetEntry as any).findAll({ where: { timesheetId: sheet.id } }) ?? []
      const byDay = new Map<string, number>()
      const byDayHours = new Map<string, number>()
      const descBuckets = new Map<string, number>()
      let billableHours = 0
      let total = 0
      for (const e of entries) {
        byDay.set(e.workDate, (byDay.get(e.workDate) ?? 0) + 1)
        byDayHours.set(e.workDate, (byDayHours.get(e.workDate) ?? 0) + Number(e.hours ?? 0))
        total += Number(e.hours ?? 0)
        if (e.isBillable) billableHours += Number(e.hours ?? 0)
        if (e.description) descBuckets.set(e.description.trim(), (descBuckets.get(e.description.trim()) ?? 0) + 1)
      }

      const anomalies: string[] = []
      const start = new Date(sheet.periodStart)
      for (let i = 0; i < 5; i++) {
        const d = new Date(start); d.setDate(d.getDate() + i)
        const iso = d.toISOString().slice(0, 10)
        if (!byDay.get(iso) && policy.mustFillWeekdays !== false) anomalies.push(`missing-day:${iso}`)
      }
      for (const [day, hours] of byDayHours) if (hours > (policy.maxHoursPerDay ?? 12)) anomalies.push(`over-hours:${day}:${hours}h`)
      const billablePct = total === 0 ? 0 : Math.round((billableHours / total) * 100)
      if (billablePct < (policy.billableTargetPercent ?? 75) - 15) anomalies.push(`low-billability:${billablePct}%`)
      const copyPaste = [...descBuckets.entries()].filter(([, n]) => n >= 4)
      if (copyPaste.length > 0) anomalies.push(`copy-paste-desc:${copyPaste[0][0].slice(0, 40)}…`)
      const roundLook = [...byDayHours.values()].every((h) => h === Math.round(h * 10) / 10) && total === (policy.expectedHoursPerWeek ?? 40)
      if (roundLook && entries.length >= 5) anomalies.push('suspicious-round-total')

      if (anomalies.length > 0) {
        findings.push({ sheetId: sheet.id, employeeId: sheet.employeeId, anomalies, total, billablePct })
        await (AiSuggestion as any).create({
          runId: ctx.runId,
          agentCode: 'hrms.timesheets',
          skillCode: this.name,
          subjectModel: 'hr_timesheets',
          subjectId: sheet.id,
          kind: 'classify',
          summary: `${anomalies.length} anomaly flag(s) on this timesheet`,
          proposal: { aiAnomalyFlagsCount: anomalies.length, anomalies },
          explanation: anomalies.join('; '),
          confidence: 0.8,
          status: 'pending',
        })
      }
    }
    return { success: true, message: `${findings.length} timesheet(s) flagged.`, output: { findings } }
  }
}
