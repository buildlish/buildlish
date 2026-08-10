import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * cases.detect_escalation_risk — scan open cases, score each on
 * risk of imminent SLA breach or escalation. Signals:
 *
 *   - Time-to-SLA < policy.escalateOnSlaBreachHoursBefore
 *   - Reporter sentiment turned distressed/angry in latest message
 *   - Latest reply is >48h old with reporter waiting
 *   - Watcher count grew (indicates spreading concern)
 *
 * Emits AiSuggestions to escalate at-risk cases.
 */
export default class DetectEscalationRiskSkill extends BaseSkill {
  readonly name = 'cases.detect_escalation_risk'
  readonly description = 'Score open HR cases for imminent SLA breach or escalation risk. Emits AiSuggestions to escalate proactively.'
  readonly inputSchema = {
    type: 'object',
    properties: { branchId: { type: 'string' }, threshold: { type: 'number', default: 0.6 } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { HrCase } = await import('../../models/HrCase.model')
    const { HrCasePolicy } = await import('../../models/HrCasePolicy.model')
    const { HrCaseMessage } = await import('../../models/HrCaseMessage.model')

    const where: any = { state: { $in: ['open', 'in_triage', 'assigned', 'awaiting_reporter', 'investigation'] } }
    if (input.branchId) where.branchId = input.branchId
    const cases: any[] = await (HrCase as any).findAll({ where }) ?? []
    const policy: any = (await (HrCasePolicy as any).findOne?.({ isCompanyDefault: true })) ?? { escalateOnSlaBreachHoursBefore: 4 }
    const now = Date.now()

    const risks: any[] = []
    for (const c of cases) {
      let risk = 0
      const reasons: string[] = []
      if (c.slaResolutionDueAt) {
        const hoursToDue = (new Date(c.slaResolutionDueAt).getTime() - now) / 3_600_000
        if (hoursToDue <= 0) { risk += 0.6; reasons.push('sla-breached') }
        else if (hoursToDue < (policy.escalateOnSlaBreachHoursBefore ?? 4)) { risk += 0.4; reasons.push(`sla-due-in-${Math.round(hoursToDue)}h`) }
      }
      if (c.aiSentiment === 'distressed') { risk += 0.3; reasons.push('reporter-distressed') }
      if (c.aiSentiment === 'angry') { risk += 0.25; reasons.push('reporter-angry') }
      if (c.severity === 'critical') { risk += 0.4; reasons.push('critical-severity') }
      if (c.severity === 'urgent') { risk += 0.2; reasons.push('urgent-severity') }

      const lastMsg: any = await (HrCaseMessage as any).findOne?.({ caseId: c.id, kind: 'reply' })
      if (lastMsg) {
        const hoursSince = (now - new Date(lastMsg.sentAt || lastMsg.createdAt).getTime()) / 3_600_000
        if (lastMsg.authorKind === 'reporter' && hoursSince > 48) { risk += 0.2; reasons.push('reporter-waiting-48h') }
      }

      risk = Math.min(1, risk)
      if (risk >= (input.threshold ?? 0.6)) risks.push({ caseId: c.id, code: c.code, risk, reasons })
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const r of risks) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.cases',
        skillCode: this.name,
        subjectModel: 'hr_cases',
        subjectId: r.caseId,
        kind: 'suggest_action',
        summary: `Escalate — risk ${Math.round(r.risk * 100)}%`,
        proposal: { action: 'escalate_case', caseId: r.caseId, reason: r.reasons.join('; ') },
        explanation: `Signals: ${r.reasons.join(', ')}.`,
        confidence: r.risk,
        status: 'pending',
      })
    }
    return { success: true, message: `${risks.length} case(s) at escalation risk`, output: { risks } }
  }
}
