import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * contractors.forecast_burn — extrapolate current spend velocity to
 * project the completion cost + date for one (or all active)
 * ContractorAssignment(s). Writes the forecast back onto the
 * assignment row and emits an AiSuggestion when forecast exceeds
 * budget (overrun risk).
 */
export default class ForecastBurnSkill extends BaseSkill {
  readonly name = 'contractors.forecast_burn'
  readonly description = 'Forecast an assignment\'s final cost + completion date from current spend velocity. Emits an overrun-risk suggestion when forecast > budget.'
  readonly inputSchema = {
    type: 'object',
    properties: { assignmentId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { ContractorAssignment } = await import('../../models/ContractorAssignment.model')
    const { ContractorInvoice } = await import('../../models/ContractorInvoice.model')

    const targets: any[] = input.assignmentId
      ? [await (ContractorAssignment as any).findById(input.assignmentId)].filter(Boolean)
      : await (ContractorAssignment as any).findAll({ where: { state: { $in: ['active', 'nearing_completion'] } } }) ?? []

    const outputs: any[] = []
    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const a of targets) {
      const invoices: any[] = await (ContractorInvoice as any).findAll({ where: { assignmentId: a.id, state: { $in: ['approved', 'paid', 'partially_paid'] } } }) ?? []
      const spent = invoices.reduce((s, i) => s + Number(i.amountGross ?? 0), 0)
      const startMs = new Date(a.startDate).getTime()
      const nowMs = Date.now()
      const daysElapsed = Math.max(1, (nowMs - startMs) / 86400000)
      const spendPerDay = spent / daysElapsed
      const budget = Number(a.budgetAmount ?? 0)
      const daysToBudget = spendPerDay > 0 ? budget / spendPerDay : Infinity
      const forecastCompleteBy = new Date(startMs + daysToBudget * 86400000)
      const scheduledEndMs = a.endDate ? new Date(a.endDate).getTime() : null
      const scheduledDaysTotal = scheduledEndMs ? (scheduledEndMs - startMs) / 86400000 : null
      const forecastFinalCost = scheduledDaysTotal ? spendPerDay * scheduledDaysTotal : spent
      const overrunAmount = forecastFinalCost - budget
      const overrunRisk = budget > 0 ? Math.max(0, Math.min(1, overrunAmount / budget)) : 0
      const burnPercent = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0

      await (ContractorAssignment as any).update?.(a.id, { committedAmount: spent, invoicedAmount: spent, burnPercent, aiForecastCompleteBy: forecastCompleteBy.toISOString().slice(0, 10), aiForecastFinalCost: forecastFinalCost, aiOverrunRisk: overrunRisk })

      if (overrunRisk > 0.2) {
        await (AiSuggestion as any).create({
          runId: ctx.runId,
          agentCode: 'hrms.contractors',
          skillCode: this.name,
          subjectModel: 'hr_contractor_assignments',
          subjectId: a.id,
          kind: 'suggest_action',
          summary: `Overrun risk ${Math.round(overrunRisk * 100)}% (${burnPercent}% burnt)`,
          proposal: { action: 'escalate_budget_conversation', assignmentId: a.id, forecastFinalCost, budgetGap: overrunAmount },
          explanation: `Current burn ${burnPercent}% (${spent} spent). At current velocity, final cost ${Math.round(forecastFinalCost)} vs budget ${budget} — overrun ${Math.round(overrunAmount)}.`,
          confidence: 0.85,
          status: 'pending',
        })
      }
      outputs.push({ assignmentId: a.id, spent, burnPercent, forecastCompleteBy, forecastFinalCost, overrunRisk })
    }
    return { success: true, message: `${outputs.length} assignment(s) forecasted.`, output: { outputs } }
  }
}
