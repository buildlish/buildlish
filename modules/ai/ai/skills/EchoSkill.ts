import { BaseSkill, type SkillContext, type SkillResult } from '../../services/BaseSkill'

/**
 * EchoSkill — the smallest possible reference skill.
 *
 * Useful as:
 *   - a smoke test that SkillRegistry's file-system discovery works
 *   - a template for new skill authors (copy, rename, fill in)
 *
 * Ship more interesting skills under your module's own
 * `modules/{code}/ai/skills/` directory.
 */
export class EchoSkill extends BaseSkill {
  readonly name = 'echo'
  readonly description = 'Returns its input verbatim. Used to verify the AI harness wiring without spending tokens.'
  readonly inputSchema = {
    type: 'object',
    properties: {
      message: { type: 'string', description: 'The text to echo back.' },
    },
    required: ['message'],
  }

  // No external tools — the skill is pure.
  readonly requiredTools: string[] = []
  readonly requiresApproval = false

  async execute(input: Record<string, any>, _context: SkillContext): Promise<SkillResult> {
    return {
      success: true,
      output: { echoed: String(input.message ?? '') },
      message: 'echoed',
    }
  }
}
