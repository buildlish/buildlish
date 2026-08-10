import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * attendance.summarize_variance — compare planned rosters vs. actual
 * Attendance rows across a period and produce a manager-facing summary
 * of variance: overtime hours, no-shows, late arrivals, unstaffed
 * slots, top absentees, worst offenders per policy.
 *
 * The output payload is the input the assistant panel LLM narrates into
 * plain English — this skill is deterministic, the narrative is not.
 */
export default class SummarizeVarianceSkill extends BaseSkill {
  readonly name = 'attendance.summarize_variance'
  readonly description = 'Aggregate planned-vs-actual attendance for a branch over a period. Returns totals + top offenders — the LLM narrates. Persists a summary AiSuggestion so the manager can drill in.'
  readonly inputSchema = {
    type: 'object',
    required: ['branchId', 'periodStart', 'periodEnd'],
    properties: {
      branchId: { type: 'string' },
      periodStart: { type: 'string', format: 'date' },
      periodEnd: { type: 'string', format: 'date' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { Attendance } = await import('../../models/Attendance.model')
    const { ShiftRoster } = await import('../../models/ShiftRoster.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const { branchId, periodStart, periodEnd } = input
    const employees: any[] = await (Employee as any).findAll({ where: { branchId, state: 'active' } }) ?? []
    const empIds = new Set(employees.map((e) => e.id))
    const empName = new Map(employees.map((e) => [e.id, e.displayName ?? `${e.firstName ?? ''} ${e.lastName ?? ''}`.trim()]))

    const rosters: any[] = await (ShiftRoster as any).findAll({
      where: { state: 'published', startDate: { $between: [periodStart, periodEnd] } },
    }) ?? []
    const plannedByEmp = new Map<string, number>()
    for (const r of rosters) {
      if (!empIds.has(r.employeeId)) continue
      plannedByEmp.set(r.employeeId, (plannedByEmp.get(r.employeeId) ?? 0) + 1)
    }

    const attendances: any[] = await (Attendance as any).findAll({
      where: { attendanceDate: { $between: [periodStart, periodEnd] } },
    }) ?? []

    const actualByEmp = new Map<string, number>()
    let totalLateMin = 0
    let totalOvertimeHours = 0
    let noShows = 0
    const noShowByEmp = new Map<string, number>()
    const lateByEmp = new Map<string, number>()

    const rosterKeys = new Set(rosters.map((r) => `${r.employeeId}|${r.startDate}`))
    const attendedKeys = new Set(attendances.map((a) => `${a.employeeId}|${a.attendanceDate}`))

    for (const a of attendances) {
      if (!empIds.has(a.employeeId)) continue
      actualByEmp.set(a.employeeId, (actualByEmp.get(a.employeeId) ?? 0) + 1)
      totalLateMin += a.lateMinutes ?? 0
      totalOvertimeHours += a.overtimeHours ?? 0
      if ((a.lateMinutes ?? 0) > 0) lateByEmp.set(a.employeeId, (lateByEmp.get(a.employeeId) ?? 0) + 1)
    }

    for (const key of rosterKeys) {
      if (!attendedKeys.has(key)) {
        noShows++
        const empId = key.split('|')[0]
        noShowByEmp.set(empId, (noShowByEmp.get(empId) ?? 0) + 1)
      }
    }

    const topAbsent = [...noShowByEmp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ employeeId: id, employeeName: empName.get(id), noShows: n }))
    const topLate = [...lateByEmp.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ employeeId: id, employeeName: empName.get(id), lateDays: n }))

    const summary = {
      branchId, periodStart, periodEnd,
      totalPlannedSlots: [...plannedByEmp.values()].reduce((a, b) => a + b, 0),
      totalAttendedSlots: [...actualByEmp.values()].reduce((a, b) => a + b, 0),
      noShows,
      totalLateMinutes: totalLateMin,
      totalOvertimeHours,
      topAbsent,
      topLate,
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.attendance',
      skillCode: this.name,
      subjectModel: 'hr_branches',
      subjectId: branchId,
      kind: 'summarize',
      summary: `${summary.noShows} no-shows · ${Math.round(totalLateMin / 60)}h late · ${Math.round(totalOvertimeHours)}h OT`,
      proposal: { kind: 'variance_summary', payload: summary },
      explanation: 'Rolling variance report for the period.',
      confidence: 1.0,
      status: 'pending',
    })

    return { success: true, message: 'Variance computed.', output: summary }
  }
}
