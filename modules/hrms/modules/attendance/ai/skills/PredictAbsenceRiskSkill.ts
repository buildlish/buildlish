import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * attendance.predict_absence_risk — for a given branch + upcoming
 * date, score each scheduled employee for likelihood of no-show or
 * late arrival, using recent attendance history + retention signals.
 *
 * Managers get "the AI thinks employee X is 70% likely to no-show
 * tomorrow — pre-line a backup?" and can accept the suggestion to
 * auto-create a shift swap request with `giveaway` kind.
 */
export default class PredictAbsenceRiskSkill extends BaseSkill {
  readonly name = 'attendance.predict_absence_risk'
  readonly description = 'Score each scheduled employee for absence risk on an upcoming date, using recent no-show history + retention risk signals. Emits AiSuggestions for high-risk shifts so managers can pre-line backups.'
  readonly inputSchema = {
    type: 'object',
    required: ['branchId', 'targetDate'],
    properties: {
      branchId: { type: 'string' },
      targetDate: { type: 'string', format: 'date' },
      riskThreshold: { type: 'number', default: 0.5 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { ShiftRoster } = await import('../../models/ShiftRoster.model')
    const { Attendance } = await import('../../models/Attendance.model')
    const { EmployeeShiftPreference } = await import('../../models/EmployeeShiftPreference.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const { branchId, targetDate, riskThreshold } = input

    const rosters: any[] = await (ShiftRoster as any).findAll({
      where: { state: 'published', startDate: targetDate },
    }) ?? []
    const empIds = rosters.map((r) => r.employeeId)
    if (empIds.length === 0) return { success: true, message: 'No rosters for target date.', output: { risks: [] } }

    const employees: any[] = await (Employee as any).findAll({ where: { id: { $in: empIds } } }) ?? []
    const empById = new Map(employees.map((e) => [e.id, e]))

    // Recent history: last 60 days
    const from = new Date(targetDate)
    from.setDate(from.getDate() - 60)
    const attend: any[] = await (Attendance as any).findAll({
      where: { employeeId: { $in: empIds }, attendanceDate: { $between: [from.toISOString().slice(0, 10), targetDate] } },
    }) ?? []
    const byEmp = new Map<string, any[]>()
    for (const a of attend) {
      const arr = byEmp.get(a.employeeId) ?? []
      arr.push(a)
      byEmp.set(a.employeeId, arr)
    }

    // Optional: retention score if the model has it
    let retentionByEmp = new Map<string, number>()
    try {
      const { EmployeeRetentionScore } = await import('../../../retention/models/EmployeeRetentionScore.model')
      const scores: any[] = await (EmployeeRetentionScore as any).findAll({ where: { employeeId: { $in: empIds } } }) ?? []
      for (const s of scores) retentionByEmp.set(s.employeeId, s.overallRiskScore ?? 0)
    } catch { /* module optional */ }

    const risks: any[] = []
    for (const r of rosters) {
      const history = byEmp.get(r.employeeId) ?? []
      const noShows = history.filter((a) => a.state === 'no_show' || a.status === 'no_show').length
      const late = history.filter((a) => (a.lateMinutes ?? 0) > 0).length
      const attempts = Math.max(1, history.length)
      const noShowRate = noShows / attempts
      const lateRate = late / attempts
      const retentionRisk = (retentionByEmp.get(r.employeeId) ?? 0) / 100
      const pref: any = await (EmployeeShiftPreference as any).findOne?.({ employeeId: r.employeeId, state: 'active' })
      const willingnessAdj = pref?.availabilityScore ? (50 - pref.availabilityScore) / 100 : 0

      const risk = Math.max(0, Math.min(1, noShowRate * 0.6 + lateRate * 0.15 + retentionRisk * 0.2 + willingnessAdj * 0.05))
      const emp = empById.get(r.employeeId)
      if (risk >= (riskThreshold ?? 0.5)) risks.push({ rosterId: r.id, employeeId: r.employeeId, employeeName: emp?.displayName, risk, noShowRate, lateRate, retentionRisk })
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const r of risks) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.attendance',
        skillCode: this.name,
        subjectModel: 'hr_shift_rosters',
        subjectId: r.rosterId,
        kind: 'suggest_action',
        summary: `High absence risk (${Math.round(r.risk * 100)}%) — ${r.employeeName}`,
        proposal: { action: 'preline_backup', rosterId: r.rosterId, employeeId: r.employeeId, targetDate },
        explanation: `Recent no-show rate ${Math.round(r.noShowRate * 100)}%, late-rate ${Math.round(r.lateRate * 100)}%, retention risk ${Math.round(r.retentionRisk * 100)}%.`,
        confidence: r.risk,
        status: 'pending',
      })
    }

    return { success: true, message: `${risks.length} high-risk shifts for ${targetDate}.`, output: { risks } }
  }
}
