import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * benefits.recommend_plan — for an employee in an open enrollment
 * window, score every eligible plan against their profile:
 *
 *   - Family shape (single, spouse, children, family)
 *   - Budget (max out-of-pocket premium per month)
 *   - Prior-year claim history (chronic condition → prefer lower
 *     deductible even at higher premium)
 *   - Special needs (maternity in the next year, mental-health
 *     coverage flagged, family with school-age children → dental)
 *   - Provider network preference (has PCP → prefer PPO)
 *
 * Emits a ranked AiSuggestion per top-3 plan on the enrollment window
 * so the employee sees "The AI thinks Gold PPO best fits your family
 * shape at $84/mo saving $310/yr in expected out-of-pocket."
 */
export default class RecommendPlanSkill extends BaseSkill {
  readonly name = 'benefits.recommend_plan'
  readonly description = 'Recommend the best benefit plan(s) for an employee based on family shape, budget, prior claims, and preferences.'
  readonly inputSchema = {
    type: 'object',
    required: ['employeeId', 'windowId'],
    properties: {
      employeeId: { type: 'string' },
      windowId: { type: 'string' },
      planKind: { type: 'string', description: 'Restrict to one kind (medical / dental / vision / life / etc.).' },
      budgetMonthlyMax: { type: 'number' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { BenefitPlan } = await import('../../models/BenefitPlan.model')
    const { BenefitEnrollmentWindow } = await import('../../models/BenefitEnrollmentWindow.model')
    const { BenefitEnrollment } = await import('../../models/BenefitEnrollment.model')
    const { BenefitClaim } = await import('../../models/BenefitClaim.model')
    const { Employee } = await import('../../../employees/models/Employee.model')
    const { EmployeeDependent } = await import('../../../employees/models/EmployeeDependent.model')

    const employee: any = await (Employee as any).findById(input.employeeId)
    const window: any = await (BenefitEnrollmentWindow as any).findById(input.windowId)
    if (!employee || !window) return { success: false, error: 'employee or window not found' }

    const dependents: any[] = await (EmployeeDependent as any).findAll({ where: { employeeId: employee.id, state: 'active' } }) ?? []
    const spouse = dependents.find((d) => ['spouse', 'partner'].includes(d.relationshipType))
    const children = dependents.filter((d) => ['child', 'stepchild'].includes(d.relationshipType))
    const hasFamily = !!spouse || children.length > 0

    const priorEnrollments: any[] = await (BenefitEnrollment as any).findAll({ where: { employeeId: employee.id } }) ?? []
    const priorClaims: any[] = await (BenefitClaim as any).findAll({ where: { employeeId: employee.id } }) ?? []
    const totalPriorClaimAmount = priorClaims.reduce((s, c) => s + Number(c.claimAmount ?? 0), 0)
    const chronicIndicator = priorClaims.filter((c) => c.claimKind === 'medical_prescription').length >= 6
    const maternityFlag = employee.gender === 'female' && spouse && !dependents.some((d) => d.relationshipType === 'child')

    const eligiblePlanIds: string[] = window.eligiblePlanIds ?? []
    const wherePlan: any = eligiblePlanIds.length ? { id: { $in: eligiblePlanIds } } : { isActive: true }
    if (input.planKind) wherePlan.planKind = input.planKind
    const plans: any[] = await (BenefitPlan as any).findAll({ where: wherePlan }) ?? []

    const monthlyCostFor = (p: any) => {
      if (children.length > 0 && spouse) return Number(p.employeeMonthlyCostFamily ?? p.employeeMonthlyCostWithChildren ?? p.employeeMonthlyCost ?? 0)
      if (spouse) return Number(p.employeeMonthlyCostWithSpouse ?? p.employeeMonthlyCost ?? 0)
      if (children.length > 0) return Number(p.employeeMonthlyCostWithChildren ?? p.employeeMonthlyCost ?? 0)
      return Number(p.employeeMonthlyCost ?? 0)
    }
    const coverageTierFor = () => {
      if (spouse && children.length > 0) return 'employee_family'
      if (spouse) return 'employee_spouse'
      if (children.length > 0) return 'employee_children'
      return 'employee_only'
    }

    const scored = plans.map((p) => {
      const parts: string[] = []
      let score = 50
      const cost = monthlyCostFor(p)
      if (input.budgetMonthlyMax && cost > input.budgetMonthlyMax) { score -= 30; parts.push('over-budget') }
      if (cost === 0) { score += 10; parts.push('no-cost') }
      if (hasFamily && p.isRecommendedForFamilies) { score += 15; parts.push('family-recommended') }
      if (chronicIndicator && Number(p.deductibleIndividual ?? 999999) < 1500) { score += 20; parts.push('low-deductible-for-chronic') }
      if (maternityFlag && p.coversMaternity) { score += 15; parts.push('maternity-coverage') }
      if (p.coversMentalHealth) { score += 5; parts.push('mental-health') }
      if (p.coversPrescriptionDrugs) { score += 3; parts.push('rx-coverage') }
      if (totalPriorClaimAmount > 5000 && p.coverageTier === 'gold') { score += 10; parts.push('history-favours-richer-coverage') }
      if (p.isPremium && !hasFamily) score -= 5
      if (p.isBudgetFriendly && (!hasFamily || (input.budgetMonthlyMax ?? Infinity) < cost * 1.5)) { score += 8; parts.push('budget-friendly') }
      if (children.length > 0 && p.childMaxAge && p.childMaxAge < 21) { score -= 3; parts.push('child-age-cap-low') }
      return { plan: p, score, monthlyCost: cost, rationale: parts.join(', ') || 'general fit' }
    })
    scored.sort((a, b) => b.score - a.score)
    const top = scored.slice(0, 3)

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const c of top) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.benefits',
        skillCode: this.name,
        subjectModel: 'hr_benefit_enrollment_windows',
        subjectId: window.id,
        kind: 'suggest_action',
        summary: `Recommend ${c.plan.name} · ${c.monthlyCost} ${c.plan.currencyCode ?? ''}/mo`,
        proposal: { action: 'create_enrollment', employeeId: employee.id, planId: c.plan.id, coverageTier: coverageTierFor(), coveredDependentIds: dependents.map((d) => d.id) },
        explanation: c.rationale,
        confidence: Math.max(0, Math.min(1, c.score / 100)),
        status: 'pending',
      })
    }

    return { success: true, message: `${top.length} plans recommended.`, output: { recommendations: top.map((c) => ({ planId: c.plan.id, planName: c.plan.name, score: c.score, monthlyCost: c.monthlyCost, rationale: c.rationale })) } }
  }
}
