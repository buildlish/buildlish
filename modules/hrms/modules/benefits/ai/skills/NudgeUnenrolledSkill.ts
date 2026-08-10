import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * benefits.nudge_unenrolled — during an open enrollment window,
 * find employees who haven't elected yet and emit a per-employee
 * suggestion that (a) reminds them and (b) primes the
 * `benefits.recommend_plan` skill so they can accept a plan in one
 * click.
 *
 * Escalates by cadence: first pass gentle, T-14 days firmer,
 * T-3 days urgent, T-0 last-call. Cadence lives on the window row.
 */
export default class NudgeUnenrolledSkill extends BaseSkill {
  readonly name = 'benefits.nudge_unenrolled'
  readonly description = 'Find employees who have not elected in an open enrollment window and emit nudges + inline plan recommendations for each.'
  readonly inputSchema = {
    type: 'object',
    required: ['windowId'],
    properties: { windowId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { BenefitEnrollmentWindow } = await import('../../models/BenefitEnrollmentWindow.model')
    const { BenefitEnrollment } = await import('../../models/BenefitEnrollment.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const window: any = await (BenefitEnrollmentWindow as any).findById(input.windowId)
    if (!window || window.state === 'closed') return { success: false, error: 'window not found or closed' }

    const eligibleIds: string[] = window.eligibleEmployeeIds ?? []
    const employees: any[] = eligibleIds.length
      ? await (Employee as any).findAll({ where: { id: { $in: eligibleIds }, state: 'active' } })
      : await (Employee as any).findAll({ where: { state: 'active' } }) ?? []

    const enrolled: any[] = await (BenefitEnrollment as any).findAll({ where: { windowId: window.id, state: { $in: ['submitted', 'awaiting_approval', 'approved', 'active', 'waived'] } } }) ?? []
    const enrolledEmpIds = new Set(enrolled.map((e) => e.employeeId))

    const missing = employees.filter((e) => !enrolledEmpIds.has(e.id))
    const now = Date.now()
    const closesAt = new Date(window.openUntil).getTime()
    const daysLeft = Math.max(0, Math.round((closesAt - now) / 86400000))
    const urgency = daysLeft <= 0 ? 'expired' : daysLeft <= 3 ? 'urgent' : daysLeft <= 14 ? 'normal' : 'low'

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const emp of missing) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.benefits',
        skillCode: this.name,
        subjectModel: 'hr_employees',
        subjectId: emp.id,
        kind: 'suggest_action',
        summary: `Nudge ${emp.displayName ?? emp.firstName} — ${daysLeft}d to enrol (${urgency})`,
        proposal: { action: 'send_enrollment_nudge', employeeId: emp.id, windowId: window.id, urgency, followUpSkill: 'benefits.recommend_plan', followUpArgs: { employeeId: emp.id, windowId: window.id } },
        explanation: `${emp.displayName ?? emp.firstName ?? 'Employee'} has not elected in "${window.name}"; ${daysLeft} day(s) remain.`,
        confidence: 0.98,
        status: 'pending',
      })
    }

    await (BenefitEnrollmentWindow as any).update?.(window.id, { lastReminderSentAt: new Date() })
    return { success: true, message: `${missing.length} employee(s) need nudging (${urgency}).`, output: { missingCount: missing.length, daysLeft, urgency } }
  }
}
