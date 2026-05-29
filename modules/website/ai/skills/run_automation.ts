import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { AutomationEngine, type AutomationEvent } from '../../services/AutomationEngine'

/**
 * run_automation — manually dispatch an automation event from the agent. Useful
 * for "test this automation against a sample event" flows.
 */
export default class RunAutomationSkill extends BaseSkill {
  readonly name = 'website.run_automation'
  readonly description = 'Dispatch an automation event so matching workflows run.'

  readonly requiresApproval = true

  readonly inputSchema = {
    type: 'object',
    required: ['event'],
    properties: {
      event: {
        type: 'object',
        description: 'Automation event payload — see AutomationEvent union.',
      },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const result = await AutomationEngine.ingest(input.event as AutomationEvent)
    return {
      success: true,
      message: `Dispatched ${result.dispatched} automation(s).`,
      output: result,
    }
  }
}
