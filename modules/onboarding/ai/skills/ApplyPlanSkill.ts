import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.apply_plan — execute an approved ConfigurationPlan.
 *
 * Heavy side effects: enables modules, installs workflow templates,
 * applies localization, seeds sample data. Requires approval — the
 * harness pauses the run for human confirmation before invoking.
 *
 * The real work happens in TenantProvisioner.apply(); this skill is a
 * thin agent-callable wrapper that surfaces the plan id + records the
 * outcome on the agent run.
 */
export default class ApplyPlanSkill extends BaseSkill {
  readonly name = 'onboarding.apply_plan'
  readonly description = 'Apply a previously proposed ConfigurationPlan. Enables modules, installs workflows, sets localization. Requires human approval before running.'
  readonly requiresApproval = true
  readonly requiredTools = []

  readonly inputSchema = {
    type: 'object',
    required: ['planId'],
    properties: {
      planId: { type: 'string', description: 'ConfigurationPlan id (status must be draft or approved).' },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { TenantProvisioner } = await import('../../src/TenantProvisioner')
    try {
      const result = await TenantProvisioner.apply(input.planId, { approvedByUserId: ctx.userId })
      return {
        success: result.failed === 0,
        message: `Provisioning complete: ${result.completed}/${result.total} step(s) succeeded${result.failed ? `, ${result.failed} failed` : ''}.`,
        output: result,
      }
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) }
    }
  }
}
