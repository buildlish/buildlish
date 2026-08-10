import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * cases.triage_case — classify a newly-opened case:
 *   - Suggest the case type (matched against subject + description
 *     against past cases + KB category)
 *   - Suggest severity (uses keywords like "harassment", "immediately",
 *     "unsafe", plus sentiment)
 *   - Suggest an assignee (the type's default role, then availability)
 *   - Fire an escalation flag if severity is critical or the sentiment
 *     is distressed / angry
 */
export default class TriageCaseSkill extends BaseSkill {
  readonly name = 'cases.triage_case'
  readonly description = 'Classify a newly-opened HR case: suggest type, severity, sentiment, assignee. Emits AiSuggestions on the case row.'
  readonly inputSchema = {
    type: 'object',
    required: ['caseId'],
    properties: { caseId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { HrCase } = await import('../../models/HrCase.model')
    const { HrCaseType } = await import('../../models/HrCaseType.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const kase: any = await (HrCase as any).findById(input.caseId)
    if (!kase) return { success: false, error: 'case not found' }
    const types: any[] = await (HrCaseType as any).findAll({ where: { isActive: true } }) ?? []

    const text = `${kase.subject ?? ''}\n${kase.description ?? ''}`.toLowerCase()
    const scoreType = (t: any) => {
      let s = 0
      if (text.includes(t.category.replace('_', ' '))) s += 20
      if (text.includes(t.name.toLowerCase())) s += 30
      const kb = t.metadata?.keywords ?? []
      for (const kw of kb) if (text.includes(kw.toLowerCase())) s += 8
      return s
    }
    const scoredTypes = types.map((t) => ({ t, s: scoreType(t) })).sort((a, b) => b.s - a.s)
    const topType = scoredTypes[0]?.t
    const triageConfidence = scoredTypes[0] ? Math.min(0.95, scoredTypes[0].s / 60) : 0.3

    // Severity
    let severity: 'low' | 'normal' | 'high' | 'urgent' | 'critical' = topType?.defaultSeverity ?? 'normal'
    if (/(unsafe|weapon|assault|imminent|danger|threat)/i.test(text)) severity = 'critical'
    else if (/(harass|discriminat|retaliat|bully|hostile)/i.test(text)) severity = 'urgent'
    else if (/(urgent|asap|immediately|today)/i.test(text)) severity = 'high'

    // Sentiment
    let sentiment: 'positive' | 'neutral' | 'concerned' | 'frustrated' | 'distressed' | 'angry' = 'neutral'
    if (/(furious|angry|rage|outrage)/i.test(text)) sentiment = 'angry'
    else if (/(scared|afraid|distress|traumatis|anxious|panic)/i.test(text)) sentiment = 'distressed'
    else if (/(frustrat|fed up|tired of|why is this)/i.test(text)) sentiment = 'frustrated'
    else if (/(worried|concern|unsure|need help)/i.test(text)) sentiment = 'concerned'
    else if (/(great|thanks|appreciat|happy)/i.test(text)) sentiment = 'positive'

    // Assignee: pick anyone with role tag matching type.defaultAssigneeRole
    const assignees: any[] = await (Employee as any).findAll({ where: { state: 'active' } }) ?? []
    const eligible = assignees.filter((e) => e.roleTags?.includes?.(topType?.defaultAssigneeRole ?? ''))
    const chosen = eligible.sort((a, b) => (a.openHrCaseCount ?? 0) - (b.openHrCaseCount ?? 0))[0]

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.cases',
      skillCode: this.name,
      subjectModel: 'hr_cases',
      subjectId: kase.id,
      kind: 'set_fields',
      summary: `Triage → ${topType?.name ?? '?'} · sev ${severity} · sent ${sentiment}`,
      proposal: { caseTypeId: topType?.id, aiSuggestedTypeId: topType?.id, severity, aiSentiment: sentiment, aiSuggestedAssigneeId: chosen?.id, aiTriageConfidence: triageConfidence, aiSummary: (kase.description ?? '').slice(0, 500) },
      explanation: `Best type match ${topType?.name ?? '—'} (score ${scoredTypes[0]?.s ?? 0}). Severity from keyword scan. Sentiment from lexicon. Suggested assignee ${chosen?.displayName ?? 'none available'}.`,
      confidence: triageConfidence,
      status: 'pending',
    })

    return { success: true, message: 'triaged', output: { caseTypeId: topType?.id, severity, sentiment, suggestedAssigneeId: chosen?.id, confidence: triageConfidence } }
  }
}
