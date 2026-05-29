/**
 * BaseSkill — the contract every file-system-shipped skill implements.
 *
 * Skills live at `modules/{any}/ai/skills/*.ts` and are discovered at
 * boot by SkillRegistry. Each one declares its name, description
 * (used by the router LLM), input schema, and an `execute` body.
 *
 * Skills are *deliberately* not full agents: they're deterministic
 * units the harness can call without LLM round-trips. An agent
 * stitches them together; SecurityGate filters which ones a given
 * caller is allowed to invoke.
 *
 * The shape mirrors the original `BaseSkill` that lived inside
 * `modules/builder/skills/` — kept compatible so builder skills can
 * migrate by changing one import.
 */

export interface SkillContext {
  /** Resolved Buildlish user the skill is running as. SecurityGate
   *  ensures this matches the inbound identity; never trust a
   *  caller-supplied user id at this layer. */
  userId: string
  tenantId?: string
  /** Optional surface (yahya_slack, app, mcp) used by SecurityGate to
   *  apply per-surface tool grants. */
  surface?: string
  persona?: string
  /** The agent run that this skill is part of, when invoked from one. */
  runId?: string
  /** Free-form bag the agent loop uses to share state across skills. */
  scratch: Record<string, any>
}

export interface SkillResult {
  success: boolean
  /** Free-form payload returned to the caller / agent loop. */
  output?: any
  /** Files the skill produced (used by code-generating skills like
   *  the builder ones). Optional — most runtime skills won't emit any. */
  artifacts?: Array<{
    type: string
    name: string
    filePath: string
    content: string
    language: string
  }>
  message?: string
  error?: string
}

export abstract class BaseSkill {
  abstract readonly name: string
  abstract readonly description: string
  abstract readonly inputSchema: Record<string, any>

  /**
   * Tool names this skill needs from the MCP layer. SecurityGate
   * intersects this with the caller's grants before execute() runs;
   * if any required tool is denied, the skill is skipped entirely
   * (better to fail loudly than silently lose capability).
   */
  readonly requiredTools: string[] = []

  /**
   * When true, every invocation hits the approval queue rather than
   * running immediately. Use for skills that send messages, move
   * money, or otherwise have visible side-effects.
   */
  readonly requiresApproval: boolean = false

  abstract execute(input: Record<string, any>, context: SkillContext): Promise<SkillResult>
}
