import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'
import { SandboxService } from '../../services/SandboxService'

/**
 * preview_sandbox — spin up (or reuse) a Bolt.new-style E2B sandbox for a
 * project, materialize its pages into the sandbox, and return the live
 * preview URL.
 */
export default class PreviewSandboxSkill extends BaseSkill {
  readonly name = 'website.preview_sandbox'
  readonly description =
    'Spin up an E2B sandbox, materialize the project into it, and return the live dev URL.'

  readonly inputSchema = {
    type: 'object',
    required: ['projectId'],
    properties: {
      projectId: { type: 'string' },
      ttlSeconds: { type: 'integer', default: 3600 },
      template: { type: 'string', default: 'nextjs' },
      materialize: { type: 'boolean', default: true },
    },
  }

  async execute(input: Record<string, any>, _ctx: SkillContext): Promise<SkillResult> {
    const sandbox = await SandboxService.createForProject({
      projectId: input.projectId,
      ttlSeconds: input.ttlSeconds ?? 3600,
      template: input.template ?? 'nextjs',
    })

    if (input.materialize !== false && sandbox.status === 'ready') {
      await SandboxService.materialize(sandbox.id).catch(() => {})
    }

    return {
      success: true,
      message: `Sandbox ${sandbox.id} (${sandbox.status})`,
      output: { sandboxId: sandbox.id, status: sandbox.status, previewUrl: sandbox.previewUrl },
    }
  }
}
