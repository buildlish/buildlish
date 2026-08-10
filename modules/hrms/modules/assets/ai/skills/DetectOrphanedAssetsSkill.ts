import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * assets.detect_orphaned_assets — find AssetAssignments still `in_use`
 * for employees whose employment has ended (`terminated`, `retired`),
 * or Assets marked `assigned` with no corresponding open assignment,
 * or holders on long leave (>90d) with no returned/reassigned trail.
 *
 * Emits AiSuggestions per orphan with a recover / reassign / write-off
 * action.
 */
export default class DetectOrphanedAssetsSkill extends BaseSkill {
  readonly name = 'assets.detect_orphaned_assets'
  readonly description = 'Detect assets still held by terminated / long-leave employees, or assets flagged assigned without an active assignment row.'
  readonly inputSchema = { type: 'object', properties: { branchId: { type: 'string' } } }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { AssetAssignment } = await import('../../models/AssetAssignment.model')
    const { Asset } = await import('../../models/Asset.model')
    const { Employee } = await import('../../../employees/models/Employee.model')

    const activeAssignments: any[] = await (AssetAssignment as any).findAll({ where: { state: { $in: ['issued', 'in_use', 'return_due', 'return_overdue'] } } }) ?? []
    const orphans: any[] = []
    for (const a of activeAssignments) {
      const emp: any = await (Employee as any).findById(a.employeeId)
      if (!emp) { orphans.push({ ...a, reason: 'employee-record-missing' }); continue }
      if (['terminated', 'retired', 'archived'].includes(emp.state)) orphans.push({ ...a, reason: `employee-${emp.state}`, employeeName: emp.displayName })
      else if (emp.state === 'on_leave' && emp.leaveStartedAt && (Date.now() - new Date(emp.leaveStartedAt).getTime()) > 90 * 86400000) orphans.push({ ...a, reason: 'employee-on-leave->90d', employeeName: emp.displayName })
    }

    const assignedAssets: any[] = await (Asset as any).findAll({ where: { state: 'assigned' } }) ?? []
    const assignedIds = new Set(activeAssignments.map((a) => a.assetId))
    for (const asset of assignedAssets) if (!assignedIds.has(asset.id)) orphans.push({ id: asset.id, assetId: asset.id, employeeId: asset.currentEmployeeId, reason: 'asset-marked-assigned-no-open-assignment' })

    const { AiSuggestion } = await import('../../../../../ai/models/AiSuggestion.model')
    for (const o of orphans) {
      await (AiSuggestion as any).create({
        runId: ctx.runId,
        agentCode: 'hrms.assets',
        skillCode: this.name,
        subjectModel: 'hr_asset_assignments',
        subjectId: o.id ?? o.assetId,
        kind: 'suggest_action',
        summary: `Orphan (${o.reason})`,
        proposal: { action: 'reconcile_orphan_asset', assignmentId: o.id, assetId: o.assetId, reason: o.reason, suggested: o.reason === 'employee-terminated' ? 'mark_returned_or_write_off' : 'contact_employee' },
        explanation: `Reason: ${o.reason}. Employee: ${o.employeeName ?? o.employeeId ?? '—'}.`,
        confidence: 0.9,
        status: 'pending',
      })
    }
    return { success: true, message: `${orphans.length} orphan(s) detected.`, output: { orphans } }
  }
}
