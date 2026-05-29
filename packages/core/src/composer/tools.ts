import type { LLMTool } from './LLMClient'

/**
 * A tool the Composer can offer to the LLM.
 *
 *   - Pure functions in TypeScript — no MCP server required
 *   - Each tool declares its input schema (JSON-Schema subset)
 *   - Result is JSON-serialisable; the engine feeds it back as the
 *     next user/tool message
 *
 * Tools can be:
 *   1. Built-in (model.search, model.read, http.get, ...)
 *   2. Registered per tenant / per session
 *   3. Imported from MCP — but optionally, not required
 */

export interface ComposerTool<TArgs = any, TResult = any> {
  name: string
  description: string
  inputSchema: Record<string, any>
  handler: (args: TArgs, ctx: ComposerToolContext) => Promise<TResult>
  /** Hide from the LLM (kept callable via internal API). */
  hidden?: boolean
  /** Require human approval before executing (dangerous writes). */
  requiresApproval?: boolean
}

export interface ComposerToolContext {
  tenantId?: string
  userId?: string
  token?: string
  /** Arbitrary metadata passed in from the host (request, headers, locale). */
  meta?: Record<string, any>
}

const registry = new Map<string, ComposerTool>()

export function registerComposerTool<TArgs = any, TResult = any>(
  tool: ComposerTool<TArgs, TResult>,
): void {
  registry.set(tool.name, tool as ComposerTool)
}

export function unregisterComposerTool(name: string): boolean {
  return registry.delete(name)
}

export function listComposerTools(): ComposerTool[] {
  return Array.from(registry.values()).filter((t) => !t.hidden)
}

export function getComposerTool(name: string): ComposerTool | undefined {
  return registry.get(name)
}

/** Convert registered tools into the LLM tool format. */
export function toolsForLLM(filter?: (t: ComposerTool) => boolean): LLMTool[] {
  return listComposerTools()
    .filter((t) => !filter || filter(t))
    .map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }))
}
