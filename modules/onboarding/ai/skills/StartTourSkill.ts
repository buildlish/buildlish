import { BaseSkill, type SkillContext, type SkillResult } from '@buildlish/module-ai'

/**
 * onboarding.start_tour — kick off a UiTour for the current user.
 *
 * Sets the active tour on the user's OnboardingSession, then pushes
 * the first step to the user's frontend via WebSocket (the frontend
 * draws a spotlight overlay).
 *
 * No approval — tours are observation-only; the user always controls
 * the input.
 */
export default class StartTourSkill extends BaseSkill {
  readonly name = 'onboarding.start_tour'
  readonly description = 'Begin an interactive UI tour for the current user. The frontend will spotlight elements and render explanations.'
  readonly inputSchema = {
    type: 'object',
    required: ['tourCode'],
    properties: {
      tourCode: { type: 'string', description: 'UiTour code, e.g. "create_first_lead"' },
      sessionId: { type: 'string', description: 'Optional onboarding session to record tour state on' },
      fromStep: { type: 'integer', default: 0 },
    },
  }

  async execute(input: Record<string, any>, ctx: SkillContext): Promise<SkillResult> {
    const { UiTour } = await import('../../models/UiTour.model')

    const tours: any[] = await (UiTour as any).findAll({
      where: { code: input.tourCode },
      limit: 1,
    }).catch(() => [])
    const tour = tours[0]
    if (!tour) return { success: false, error: `tour "${input.tourCode}" not found` }

    const steps: any[] = Array.isArray(tour.steps) ? tour.steps : []
    const stepIndex = Math.max(0, Math.min(Number(input.fromStep || 0), steps.length - 1))
    const step = steps[stepIndex] || null

    // Update tour stats
    await UiTour.update(tour.id, { timesStarted: (tour.timesStarted || 0) + 1 }).catch(() => {})

    // Record on session
    if (input.sessionId) {
      const { OnboardingSession } = await import('../../models/OnboardingSession.model')
      await OnboardingSession.update(input.sessionId, {
        activeTourCode: tour.code,
        activeTourStep: stepIndex,
        phase: 'tour',
      }).catch(() => {})
    }

    // Push to frontend
    await pushUiEvent(ctx.userId, 'ui:tour_start', {
      tourCode: tour.code,
      tourName: tour.name,
      landingUrl: tour.landingUrl,
      stepIndex,
      step,
    })

    return {
      success: true,
      message: `Tour "${tour.name}" started; ${steps.length} step(s)`,
      output: { tourId: tour.id, stepCount: steps.length, currentStep: stepIndex, landingUrl: tour.landingUrl, step },
    }
  }
}

async function pushUiEvent(userId: string, event: string, payload: any): Promise<void> {
  if (!userId) return
  try {
    const core: any = await import('@buildlish/core')
    const ws = core.websocketService || core.WebSocketService
    if (ws?.emitToUser) ws.emitToUser(userId, event, payload)
  } catch { /* websocket optional in tests */ }
}
