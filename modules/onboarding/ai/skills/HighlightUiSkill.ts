import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.highlight_ui — fire-and-forget spotlight on a UI
 * element while the consultant explains it in text.
 *
 * Frontend listens on `ui:highlight` over the user's WebSocket room
 * and draws an overlay around the matched element. Optional `routeHint`
 * tells the user where to navigate first.
 *
 * No approval — purely view-side.
 */
export default class HighlightUiSkill extends BaseSkill {
  readonly name = 'onboarding.highlight_ui'
  readonly description = 'Spotlight a UI element for the current user. Use to point at the button you just told them to click.'
  readonly inputSchema = {
    type: 'object',
    required: ['selector'],
    properties: {
      selector: { type: 'string', description: 'CSS selector of the element to highlight.' },
      title: { type: 'string' },
      body: { type: 'string', description: 'Short explanation rendered in the tooltip.' },
      routeHint: { type: 'string', description: 'Hash route the user should be on, e.g. "#/crm/leads".' },
      placement: { type: 'string', enum: ['top', 'bottom', 'left', 'right', 'auto', 'center'], default: 'auto' },
      durationMs: { type: 'integer', default: 6000 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    if (!ctx.userId) return { success: false, error: 'no user id in context' }
    try {
      const core: any = await import('@buildlish/core')
      const ws = core.websocketService || core.WebSocketService
      if (!ws?.emitToUser) {
        return { success: false, error: 'websocket service unavailable' }
      }
      ws.emitToUser(ctx.userId, 'ui:highlight', {
        selector: input.selector,
        title: input.title,
        body: input.body,
        routeHint: input.routeHint,
        placement: input.placement || 'auto',
        durationMs: input.durationMs || 6000,
        emittedAt: new Date().toISOString(),
      })
      return {
        success: true,
        message: `Highlighted ${input.selector}`,
        output: { selector: input.selector, routeHint: input.routeHint },
      }
    } catch (err: any) {
      return { success: false, error: err?.message || String(err) }
    }
  }
}
