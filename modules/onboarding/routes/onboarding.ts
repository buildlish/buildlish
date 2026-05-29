import { Router, Request, Response } from 'express'

const router = Router()

/**
 * Onboarding routes — thin REST surface so a frontend (or external
 * caller) can drive a consultant session.
 *
 * The heavy lifting happens inside the AI agents — these endpoints
 * mostly bridge HTTP requests to AgentHarness.stream() and persist the
 * resulting messages to the session log.
 */

router.post('/sessions', async (req: Request, res: Response) => {
  try {
    const { BusinessProfile } = await import('../models/BusinessProfile.model')
    const { OnboardingSession } = await import('../models/OnboardingSession.model')
    const userId = (req as any).userId || req.body.userId
    const profileName = req.body.profileName || 'New business'

    const profile: any = await BusinessProfile.create({
      name: profileName,
      ownerUserId: userId || null,
      companyId: req.body.companyId || null,
      status: 'drafting',
    })
    const session: any = await OnboardingSession.create({
      businessProfileId: profile.id,
      userId: userId || null,
      companyId: req.body.companyId || null,
      phase: 'greeting',
    })

    res.json({ success: true, data: { sessionId: session.id, profileId: profile.id } })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

router.post('/sessions/:id/messages', async (req: Request, res: Response) => {
  const { OnboardingSession } = await import('../models/OnboardingSession.model')
  const { OnboardingMessage } = await import('../models/OnboardingMessage.model')
  try {
    const session: any = await OnboardingSession.findById(req.params.id!)
    if (!session) return res.status(404).json({ success: false, error: 'session not found' })

    // Record the user turn
    await OnboardingMessage.create({
      sessionId: session.id,
      role: 'user',
      content: String(req.body.content || ''),
    })

    // Invoke the consultant agent
    const aiModuleId = '@buildlish/module-ai'
    let agentOutput: any = null
    try {
      const ai: any = await import(/* @vite-ignore */ aiModuleId)
      const userId = (req as any).userId || session.userId
      const claim: any = userId
        ? { kind: 'jwt', jwtPayload: { userId, tenantId: session.companyId || undefined } }
        : { kind: 'system' }
      const identity = ai.SecurityGate.resolveIdentity(claim, 'app')
      const result = await ai.AgentHarness.run(identity, {
        agentCode: 'onboarding.business_consultant',
        triggerType: 'api',
        triggerRef: `onboarding_session:${session.id}`,
        runAsUserId: userId || undefined,
        input: {
          message: req.body.content || '',
          sessionId: session.id,
          profileId: session.businessProfileId,
          phase: session.phase,
        },
      })
      agentOutput = result
    } catch (err: any) {
      return res.status(500).json({ success: false, error: `agent run failed: ${err?.message || String(err)}` })
    }

    // Record the assistant turn
    const assistantMsg: any = await OnboardingMessage.create({
      sessionId: session.id,
      role: 'assistant',
      content: agentOutput?.output?.message || agentOutput?.output?.text || JSON.stringify(agentOutput?.output || {}),
      toolCalls: agentOutput?.steps?.filter((s: any) => s.kind === 'tool_call') || null,
      promptTokens: agentOutput?.tokensUsed?.prompt || 0,
      completionTokens: agentOutput?.tokensUsed?.completion || 0,
    })

    await OnboardingSession.update(session.id, {
      messageCount: (session.messageCount || 0) + 2,
      totalTokens: (session.totalTokens || 0) + (agentOutput?.tokensUsed?.total || 0),
    })

    res.json({ success: true, data: { messageId: assistantMsg.id, agent: agentOutput } })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

router.get('/sessions/:id', async (req: Request, res: Response) => {
  try {
    const { OnboardingSession } = await import('../models/OnboardingSession.model')
    const { OnboardingMessage } = await import('../models/OnboardingMessage.model')
    const session: any = await OnboardingSession.findById(req.params.id!)
    if (!session) return res.status(404).json({ success: false, error: 'not found' })
    const messages: any[] = await (OnboardingMessage as any).findAll({
      where: { sessionId: session.id },
      orderBy: [{ field: 'created_at', direction: 'asc' }],
      limit: 500,
    }).catch(() => [])
    res.json({ success: true, data: { session, messages } })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

router.post('/sessions/:id/apply-plan', async (req: Request, res: Response) => {
  try {
    const { ConfigurationPlan } = await import('../models/ConfigurationPlan.model')
    const { TenantProvisioner } = await import('../src/TenantProvisioner')

    const planId = req.body.planId
    if (!planId) return res.status(400).json({ success: false, error: 'planId required' })
    const plan: any = await ConfigurationPlan.findById(planId)
    if (!plan) return res.status(404).json({ success: false, error: 'plan not found' })

    const result = await TenantProvisioner.apply(planId, {
      approvedByUserId: (req as any).userId || req.body.userId,
    })
    res.json({ success: result.failed === 0, data: result })
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message })
  }
})

router.get('/recipes', async (req: Request, res: Response) => {
  try {
    const { BusinessRecipe } = await import('../models/BusinessRecipe.model')
    const where: Record<string, any> = {}
    if (req.query.industry) where.industry = req.query.industry
    if (req.query.country) {
      // jsonb containment via raw — fall back to simple findAll otherwise
    }
    const rows: any[] = await (BusinessRecipe as any).findAll({
      where,
      orderBy: [{ field: 'industry', direction: 'asc' }, { field: 'matchScore', direction: 'desc' }],
      limit: 200,
    }).catch(() => [])
    res.json({ success: true, data: rows })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

router.get('/tours/:code', async (req: Request, res: Response) => {
  try {
    const { UiTour } = await import('../models/UiTour.model')
    const rows: any[] = await (UiTour as any).findAll({
      where: { code: req.params.code },
      limit: 1,
    }).catch(() => [])
    if (rows.length === 0) return res.status(404).json({ success: false, error: 'tour not found' })
    res.json({ success: true, data: rows[0] })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message })
  }
})

export { router as onboardingRoutes }
