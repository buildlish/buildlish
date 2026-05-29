import { MCPServer } from '@buildlish/core'
import { SkillRegistry, type DiscoveredSkill } from './SkillRegistry'
import { ToolRegistry, type UiActionInput } from './ToolRegistry'
import type { ArtifactBlock } from '../components/AssistantPanel/protocol'

/**
 * SkillMcpBridge — turn every file-system skill into a callable MCP
 * tool *and* a callable tool inside the AssistantPanel ToolRegistry.
 *
 * Convention: a skill at `modules/{code}/ai/skills/MySkill.ts` whose
 * `name = "my_skill"` becomes the tool `skill.{code}.my_skill`. Two
 * registrations land per skill:
 *
 *   1. MCPServer.registerTool — for external MCP clients and any
 *      agent driven through MCP transports.
 *   2. ToolRegistry.register — for the in-process AssistantPanel
 *      streaming route, so Yahya can call the skill directly during
 *      a chat without a network hop.
 *
 * Skill results may opt into richer client behaviour by setting:
 *
 *   - `output.artifact` (ArtifactBlock)  → renders on the canvas
 *   - `output.uiActions` (UiAction[])    → drives the live cursor
 *
 * Skills that just return plain data are still useful — the LLM gets
 * the JSON back as a tool result like any other tool.
 *
 * Idempotent: calling registerAll() a second time replaces previous
 * registrations (SkillRegistry.discoverAll already clears its map).
 */
export function registerSkillsAsMcpTools(): {
  registered: number
  errors: Array<{ skill: string; error: string }>
} {
  const errors: Array<{ skill: string; error: string }> = []
  let registered = 0

  for (const discovered of SkillRegistry.list()) {
    try {
      registerOne(discovered)
      registered++
    } catch (err: any) {
      errors.push({
        skill: `${discovered.sourceModule}.${discovered.instance.name}`,
        error: err?.message || String(err),
      })
    }
  }

  return { registered, errors }
}

function registerOne(discovered: DiscoveredSkill): void {
  const skill = discovered.instance
  const toolName = `skill.${discovered.sourceModule}.${skill.name}`

  // ── MCP registration (for external MCP clients) ──
  MCPServer.registerTool(
    {
      name: toolName,
      description: skill.description,
      inputSchema: skill.inputSchema || { type: 'object', properties: {} },
      requiresApproval: (skill as any).requiresApproval === true,
      module: discovered.sourceModule,
    },
    async (args) => {
      // System-level identity. AssistantPanel calls go through the
      // ToolRegistry path below, which has the real ResolvedIdentity.
      const result = await skill.execute(args || {}, {
        userId: String((args as any)?._buildlishUserId ?? 'system'),
        scratch: {},
      })
      return {
        content: [{ type: 'text', text: JSON.stringify(result.output ?? { ok: result.success }, null, 2) }],
        isError: !result.success,
      }
    },
  )

  // ── ToolRegistry registration (in-process AssistantPanel) ──
  ToolRegistry.register({
    name: toolName,
    description: skill.description,
    inputSchema: skill.inputSchema || { type: 'object', properties: {} },
    requiresApproval: (skill as any).requiresApproval === true,
    async execute(args, ctx) {
      const result = await skill.execute(args || {}, {
        userId: ctx.identity.userId,
        tenantId: ctx.identity.tenantId,
        scratch: {},
      })
      // Skill results can opt into Mosaic-style behaviour by stashing
      // an artifact / uiActions on output. Pick them out and surface
      // through ToolResult so the SSE route emits the right events.
      const output: any = result.output
      const artifact = output && typeof output === 'object'
        ? (output.artifact as ArtifactBlock | undefined)
        : undefined
      const uiActions = output && typeof output === 'object' && Array.isArray(output.uiActions)
        ? (output.uiActions as UiActionInput[])
        : undefined
      return {
        ok: !!result.success,
        summary: result.message,
        data: output,
        artifact,
        uiActions,
        error: result.error,
      }
    },
  })
}
