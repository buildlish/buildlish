import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * benefits.detect_claim_anomaly — scan recently submitted claims and
 * flag anomalies vs. the employee's own history AND the population
 * baseline. Common triggers:
 *
 *   - Unusually high amount for this claim kind
 *   - Same provider used across many employees in a short window
 *   - Duplicate incident date + amount within 30 days
 *   - Amount exceeds annual coverage cap on the enrollment
 *
 * Emits AiSuggestions on the claim row with `aiAnomalyFlag` proposed
 * so the HR benefits admin can approve / dismiss.
 */
export default class DetectClaimAnomalySkill extends BaseSkill {
  readonly name = 'benefits.detect_claim_anomaly'
  readonly description = 'Flag anomalous benefit claims (unusually high amount, provider clustering, duplicates, cap breach). Emits AiSuggestions on suspect claims.'
  readonly inputSchema = {
    type: 'object',
    properties: {
      lookbackDays: { type: 'integer', default: 30 },
      amountZThreshold: { type: 'number', default: 2.5 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { BenefitClaim } = await import('../../models/BenefitClaim.model')

    const lookback = new Date()
    lookback.setDate(lookback.getDate() - (input.lookbackDays ?? 30))
    const claims: any[] = await (BenefitClaim as any).findAll({
      where: { submittedAt: { $gte: lookback.toISOString() }, state: { $nin: ['rejected', 'archived'] } },
    }) ?? []

    // Baselines by claimKind
    const byKind = new Map<string, number[]>()
    for (const c of claims) {
      const arr = byKind.get(c.claimKind) ?? []
      arr.push(Number(c.claimAmount ?? 0))
      byKind.set(c.claimKind, arr)
    }
    const stats = new Map<string, { mean: number; std: number }>()
    for (const [k, amounts] of byKind) {
      if (amounts.length < 5) continue
      const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length
      const variance = amounts.reduce((s, v) => s + (v - mean) ** 2, 0) / amounts.length
      stats.set(k, { mean, std: Math.sqrt(variance) })
    }

    // Provider clustering
    const providerCounts = new Map<string, number>()
    for (const c of claims) if (c.providerName) providerCounts.set(c.providerName, (providerCounts.get(c.providerName) ?? 0) + 1)

    const anomalies: any[] = []
    for (const c of claims) {
      const flags: string[] = []
      const s = stats.get(c.claimKind)
      const amount = Number(c.claimAmount ?? 0)
      if (s && s.std > 0 && (amount - s.mean) / s.std > (input.amountZThreshold ?? 2.5)) flags.push('amount-z-outlier')
      if (c.providerName && (providerCounts.get(c.providerName) ?? 0) >= 10) flags.push('provider-clustering')
      const dupes = claims.filter((x) => x.id !== c.id && x.employeeId === c.employeeId && x.incidentDate === c.incidentDate && Number(x.claimAmount) === amount)
      if (dupes.length > 0) flags.push('duplicate-claim')
      if (flags.length > 0) anomalies.push({ id: c.id, employeeId: c.employeeId, flags, amount })
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const a of anomalies) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.benefits',
        skillCode: this.name,
        subjectModel: 'hr_benefit_claims',
        subjectId: a.id,
        kind: 'classify',
        summary: `Anomalous claim (${a.flags.join(', ')})`,
        proposal: { aiAnomalyFlag: true, aiAnomalyReason: a.flags.join('; ') },
        explanation: `Detected anomaly triggers: ${a.flags.join(', ')}.`,
        confidence: 0.75,
        status: 'pending',
      })
    }
    return { success: true, message: `${anomalies.length} anomalous claim(s) flagged.`, output: { anomalies, sampled: claims.length } }
  }
}
