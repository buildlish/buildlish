import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * BrowserNode — `goto` / `act` / `extract` against a BrowserSession.
 *
 * Single workflow node with a `primitive` parameter so an editor
 * doesn't have to expose three near-identical nodes. The browser
 * module is an optional dep — when missing this degrades cleanly
 * (the workflow continues with a `status: 'skipped'` item).
 *
 * Caching note: subsequent `act` calls on the same session +
 * instruction reuse the cached selector, so a repeated workflow
 * approaches zero LLM cost after the first run.
 */
export class BrowserNode implements IWorkflowNode {
  type = 'browser'
  category = 'action' as const
  name = 'Browser'
  description = 'Drive a browser session: goto / act / extract. Wraps Stagehand with selector caching.'
  inputs = 1
  outputs = 1

  async execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext,
  ): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const primitive = String(parameters.primitive || 'act')
    const sessionId = parameters.sessionId || item.sessionId
    const instruction = String(parameters.instruction ?? parameters.url ?? item.instruction ?? '')
    if (!sessionId) return { items: [{ error: 'browser node requires `sessionId`' }] }
    if (!instruction) return { items: [{ error: 'browser node requires `instruction` (or `url` for goto)' }] }

    try {
      const browserModuleId = '@buildlish/module-browser'
      const browser: any = await import(/* @vite-ignore */ browserModuleId)
      const ctx = {
        sessionId: String(sessionId),
        runRef: `workflow:${context.workflowCode || context.workflowId}:${context.executionId}`,
      }
      switch (primitive) {
        case 'goto': {
          const r = await browser.BrowserService.goto(ctx, instruction)
          return { items: [{ ...r, primitive }] }
        }
        case 'extract': {
          const r = await browser.BrowserService.extract(ctx, instruction, parameters.schema)
          return { items: [{ ...r, primitive }] }
        }
        case 'act':
        default: {
          const r = await browser.BrowserService.act(ctx, instruction)
          return { items: [{ ...r, primitive }] }
        }
      }
    } catch (err: any) {
      return { items: [{ status: 'skipped', reason: 'browser module not available', detail: err?.message || String(err) }] }
    }
  }
}
