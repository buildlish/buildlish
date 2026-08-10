import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * contractors.classify_risk — score a Contractor's misclassification
 * risk against the IR35 / 1099 / SG-C fact pattern:
 *
 *   Higher risk signals (control by us + integration into ops):
 *     - Sole engagement (no other clients)
 *     - Long tenure (>18mo continuous)
 *     - Fixed schedule + reports to a manager
 *     - Uses our equipment / email domain
 *     - No SDS (IR35 Status Determination Statement)
 *     - Same team badge as employees, appears on org chart
 *
 * The score drives an aiRecommendation: maintain / restructure /
 * convert-to-employee / escalate-to-legal.
 */
export default class ClassifyRiskSkill extends BaseSkill {
  readonly name = 'contractors.classify_risk'
  readonly description = 'Score a contractor for misclassification risk (IR35 / 1099 / SG-C) and recommend maintain / restructure / convert-to-employee.'
  readonly inputSchema = {
    type: 'object',
    required: ['contractorId'],
    properties: { contractorId: { type: 'string' } },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { Contractor } = await import('../../models/Contractor.model')
    const { ContractorAssignment } = await import('../../models/ContractorAssignment.model')

    const c: any = await (Contractor as any).findById(input.contractorId)
    if (!c) return { success: false, error: 'contractor not found' }
    const assignments: any[] = await (ContractorAssignment as any).findAll({ where: { contractorId: c.id } }) ?? []
    const activeAssignments = assignments.filter((a) => ['active', 'nearing_completion', 'paused'].includes(a.state))

    const signals: any[] = []
    const add = (signal: string, weight: number, why: string) => signals.push({ signal, weight, why })

    if (activeAssignments.length === 1) add('sole_engagement', 0.15, 'Only one active assignment — could indicate exclusivity.')
    if (c.firstEngagedAt) {
      const months = (Date.now() - new Date(c.firstEngagedAt).getTime()) / (30 * 86400000)
      if (months > 18) add('long_tenure', 0.2, `${Math.round(months)} months since first engagement — long tenure raises exclusivity flags.`)
    }
    if (!c.hasSignedContract) add('missing_contract', 0.1, 'No signed contract on file.')
    if (c.engagementKind === 'ltd_company_uk_ir35' && !activeAssignments.some((a) => a.ir35Determination === 'outside')) add('no_ir35_sds_outside', 0.25, 'UK Ltd contractor without an "outside IR35" SDS — treat as inside by default.')
    if (activeAssignments.some((a) => a.isOpenEnded)) add('open_ended_sow', 0.1, 'Open-ended SOW — HMRC/IRS treat this as an employment indicator.')
    if (c.engagementKind === 'freelancer_1099_us' && (c.rateUnit === 'hour' || c.rateUnit === 'day') && activeAssignments.some((a) => a.billingRate < 50)) add('low_hourly_1099', 0.1, 'Low hourly 1099 rate signals dependency + control.')
    if (c.metadata?.usesCompanyLaptop) add('uses_company_equipment', 0.15, 'Uses company-issued equipment (control indicator).')
    if (c.metadata?.usesCompanyEmail) add('uses_company_email', 0.15, 'Uses @company.com email address (integration indicator).')
    if (c.metadata?.appearsOnOrgChart) add('appears_on_org_chart', 0.2, 'Appears on internal org chart alongside employees.')
    if (c.metadata?.reportsToManager) add('reports_to_manager', 0.15, 'Has a direct-line manager relationship (control indicator).')

    const risk = Math.min(1, signals.reduce((s, x) => s + x.weight, 0))
    const recommendation = risk > 0.75 ? 'convert_to_employee' : risk > 0.5 ? 'restructure_engagement' : risk > 0.3 ? 'add_agency_buffer' : 'maintain_contractor'

    await (Contractor as any).update?.(c.id, { misclassificationRiskScore: risk, misclassificationLastEvaluatedAt: new Date(), misclassificationSignals: signals, aiRecommendation: recommendation })

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    await (AiSuggestion as any).create({
      runId: ctx.runId,
      agentCode: 'hrms.contractors',
      skillCode: this.name,
      subjectModel: 'hr_contractors',
      subjectId: c.id,
      kind: 'classify',
      summary: `Misclassification risk ${Math.round(risk * 100)}% → ${recommendation}`,
      proposal: { misclassificationRiskScore: risk, aiRecommendation: recommendation },
      explanation: signals.map((s) => `• ${s.signal} (+${s.weight}) — ${s.why}`).join('\n'),
      confidence: 0.85,
      status: 'pending',
    })
    return { success: true, message: `Risk ${Math.round(risk * 100)}% — ${recommendation}`, output: { risk, recommendation, signals } }
  }
}
