import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * assets.auto_provision_on_hire — walk the AssetProvisioningRule set
 * for a new hire (or role change) and, for each matching rule, emit
 * an AiSuggestion to create an AssetAssignment. Rules are matched
 * by specificity: exact-role beats department beats company-default.
 *
 * When available inventory covers the request, the suggestion binds
 * the specific `assetId`; otherwise it stays category-only and
 * creates a procurement AssetRequest.
 */
export default class AutoProvisionOnHireSkill extends BaseSkill {
  readonly name = 'assets.auto_provision_on_hire'
  readonly description = 'Given an employee + event (hire / role_change / etc.), match provisioning rules and emit AssetAssignment suggestions per matched rule.'
  readonly inputSchema = {
    type: 'object',
    required: ['employeeId'],
    properties: {
      employeeId: { type: 'string' },
      event: { type: 'string', enum: ['hire', 'role_change', 'promotion', 'transfer', 'refresh_cycle', 'wfh_election'], default: 'hire' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { AssetProvisioningRule } = await import('../../models/AssetProvisioningRule.model')
    const { Asset } = await import('../../models/Asset.model')
    const { AssetAssignment } = await import('../../models/AssetAssignment.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const employee: any = await (Employee as any).findById(input.employeeId)
    if (!employee) return { success: false, error: 'employee not found' }

    const rules: any[] = await (AssetProvisioningRule as any).findAll({ where: { isActive: true, provisionOnEvent: input.event ?? 'hire' } }) ?? []
    const specificityOf = (r: any) => (r.targetJobPositionId === employee.jobPositionId ? 4 : 0) + (r.targetDepartmentId === employee.departmentId ? 2 : 0) + (r.targetBranchId === employee.branchId ? 1 : 0)
    const matches = rules
      .map((r) => ({ r, s: specificityOf(r) }))
      .filter(({ r, s }) => {
        if (r.targetJobPositionId && r.targetJobPositionId !== employee.jobPositionId) return false
        if (r.targetDepartmentId && r.targetDepartmentId !== employee.departmentId) return false
        if (r.targetBranchId && r.targetBranchId !== employee.branchId) return false
        if (r.targetWorkMode && r.targetWorkMode !== 'any' && r.targetWorkMode !== employee.workMode) return false
        return true
      })
      .sort((a, b) => b.s - a.s)

    const seenCategories = new Set<string>()
    const proposals: any[] = []
    for (const m of matches) {
      const r = m.r
      if (seenCategories.has(r.assetCategoryId)) continue
      seenCategories.add(r.assetCategoryId)

      const available: any = await (Asset as any).findOne?.({ assetCategoryId: r.assetCategoryId, state: 'available' })
      const isInStock = !!available
      proposals.push({
        ruleId: r.id, assetCategoryId: r.assetCategoryId, preferredModel: r.preferredModel,
        assetIdIfInStock: available?.id ?? null, isInStock,
        assignmentReason: input.event ?? 'hire',
        confidence: isInStock ? 0.92 : 0.7,
        rationale: `Rule ${r.name} matched (specificity ${m.s})${isInStock ? ' — asset in stock' : ' — needs procurement'}.`,
      })
    }

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const p of proposals) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.assets',
        skillCode: this.name,
        subjectModel: 'hr_employees',
        subjectId: employee.id,
        kind: 'suggest_action',
        summary: p.isInStock ? `Assign ${p.preferredModel ?? 'asset'} (in stock)` : `Procure + assign ${p.preferredModel ?? 'asset'}`,
        proposal: {
          action: p.isInStock ? 'create_asset_assignment' : 'create_asset_request',
          employeeId: employee.id,
          assetId: p.assetIdIfInStock,
          assetCategoryId: p.assetCategoryId,
          preferredModel: p.preferredModel,
          assignmentReason: p.assignmentReason,
        },
        explanation: p.rationale,
        confidence: p.confidence,
        status: 'pending',
      })
    }
    return { success: true, message: `${proposals.length} provisioning suggestion(s) emitted for ${employee.displayName ?? employee.id}.`, output: { proposals } }
  }
}
