import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * cases.suggest_reply — draft a public reply to the reporter,
 * grounded in HrKnowledgeArticles + similar past cases. Never
 * auto-sends unless the case policy's `autoReplyEnabled` +
 * `autoReplyThreshold` are cleared. Always cites the article ids
 * used so the HR reviewer can verify.
 */
export default class SuggestReplySkill extends BaseSkill {
  readonly name = 'cases.suggest_reply'
  readonly description = 'Draft a public reply for an HR case, grounded in knowledge-base articles and similar past cases. Cites source article ids.'
  readonly inputSchema = {
    type: 'object',
    required: ['caseId'],
    properties: { caseId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { HrCase } = await import('../../models/HrCase.model')
    const { HrCaseType } = await import('../../models/HrCaseType.model')
    const { HrCaseMessage } = await import('../../models/HrCaseMessage.model')
    const { HrKnowledgeArticle } = await import('../../models/HrKnowledgeArticle.model')
    const { HrCasePolicy } = await import('../../models/HrCasePolicy.model')

    const kase: any = await (HrCase as any).findById(input.caseId)
    if (!kase) return { success: false, error: 'case not found' }
    if (kase.isConfidential) return { success: false, error: 'confidential case — reply drafting disabled' }

    const type: any = await (HrCaseType as any).findById(kase.caseTypeId)
    const articles: any[] = await (HrKnowledgeArticle as any).findAll({
      where: { isPublished: true, category: type?.category ?? 'general' },
    }) ?? []

    const query = `${kase.subject ?? ''} ${kase.description ?? ''}`.toLowerCase()
    const scoreArticle = (a: any) => {
      let s = 0
      const kw = a.keyTerms ?? []
      for (const term of kw) if (query.includes(term.toLowerCase())) s += 10
      if (query.includes(a.title.toLowerCase().slice(0, 20))) s += 15
      const faqs = a.faqPairs ?? []
      for (const p of faqs) if (query.includes(p.question?.toLowerCase()?.slice(0, 30) ?? '__')) s += 20
      return s
    }
    const ranked = articles.map((a) => ({ a, s: scoreArticle(a) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3)

    const policy: any = (await (HrCasePolicy as any).findOne?.({ isCompanyDefault: true })) ?? { autoReplyEnabled: false, autoReplyThreshold: 0.85, requireKbCitationForAutoReply: true }

    const confidence = ranked.length === 0 ? 0.3 : Math.min(0.95, ranked[0].s / 40)

    const bodyPreview = ranked.length > 0
      ? `Hi,\n\nThanks for reaching out. Based on our policy, ${ranked[0].a.summary ?? ranked[0].a.title}.\n\nMore detail is in "${ranked[0].a.title}" in the handbook.\n\nIf that doesn't fully answer your question, reply here and we'll dig in.\n\n— HR`
      : 'Hi, thanks for reaching out — a member of the HR team will get back to you shortly.'

    const msg: any = await (HrCaseMessage as any).create({
      caseId: kase.id,
      authorKind: 'ai_assistant',
      audience: 'internal_hr',
      kind: 'ai_draft',
      body: bodyPreview,
      aiSourceArticleIds: ranked.map((r) => r.a.id),
      aiConfidence: confidence,
    })

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.cases',
      skillCode: this.name,
      subjectModel: 'hr_cases',
      subjectId: kase.id,
      kind: 'suggest_action',
      summary: `AI reply drafted (${ranked.length} KB citation${ranked.length === 1 ? '' : 's'})`,
      proposal: { action: 'send_case_message', caseMessageId: msg.id, sendAsAudience: 'public' },
      explanation: `Grounded in ${ranked.map((r) => r.a.title).join(', ') || 'no KB match'}.`,
      confidence,
      status: 'pending',
    })

    for (const r of ranked) await (HrKnowledgeArticle as any).update?.(r.a.id, { aiCitationCount: (r.a.aiCitationCount ?? 0) + 1 })

    const eligibleForAutoReply = policy.autoReplyEnabled && confidence >= (policy.autoReplyThreshold ?? 0.85) && (!policy.requireKbCitationForAutoReply || ranked.length > 0) && !kase.isSensitive
    return { success: true, message: eligibleForAutoReply ? 'AI reply eligible for auto-send' : 'AI reply drafted — awaiting HR review', output: { caseMessageId: msg.id, confidence, citations: ranked.map((r) => r.a.id), autoSendEligible: eligibleForAutoReply } }
  }
}
