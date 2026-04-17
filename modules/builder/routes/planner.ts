import { Router, Request, Response } from 'express'
import { logger } from '@buildlish/core'
import { PlannerService } from '../services/PlannerService'
import { BuilderPlan } from '../models/BuilderPlan.model'

const router = Router()

// ─── Generate Plan ──────────────────────────────────────────────
// POST /api/builder/planner/generate
// Takes a description and returns a full phased plan with Mermaid diagrams.

router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { description } = req.body

    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({
        success: false,
        error: 'description is required and must be at least 10 characters',
      })
    }

    const plan = PlannerService.generatePlan(description.trim())

    res.json({
      success: true,
      data: plan,
    })
  } catch (error: any) {
    logger.error('Planner generate error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Generate & Save Plan ───────────────────────────────────────
// POST /api/builder/planner/create
// Generates a plan and persists it to the database.

router.post('/create', async (req: Request, res: Response) => {
  try {
    const { description } = req.body
    const userId = (req as any).user?.id

    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({
        success: false,
        error: 'description is required and must be at least 10 characters',
      })
    }

    const planResult = PlannerService.generatePlan(description.trim())
    const saved = await PlannerService.savePlan(planResult, userId)

    res.json({
      success: true,
      data: {
        plan: saved,
        diagrams: {
          erd: planResult.erdDiagram,
          workflow: planResult.workflowDiagram,
          userJourney: planResult.userJourneyDiagram,
        },
      },
    })
  } catch (error: any) {
    logger.error('Planner create error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Get Plan ───────────────────────────────────────────────────
// GET /api/builder/planner/:id

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const plan = await BuilderPlan.findById(req.params.id)
    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' })
    }
    res.json({ success: true, data: plan })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── List Plans ─────────────────────────────────────────────────
// GET /api/builder/planner

router.get('/', async (_req: Request, res: Response) => {
  try {
    const plans = await BuilderPlan.findAll({
      orderBy: [{ field: 'createdAt', direction: 'DESC' }] as any,
    })
    res.json({ success: true, data: plans })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Update Task Status ─────────────────────────────────────────
// PATCH /api/builder/planner/:id/task
// Body: { phaseId, taskId, status }

router.patch('/:id/task', async (req: Request, res: Response) => {
  try {
    const { phaseId, taskId, status } = req.body

    if (!phaseId || !taskId || !status) {
      return res.status(400).json({
        success: false,
        error: 'phaseId, taskId, and status are required',
      })
    }

    if (!['pending', 'done', 'skipped'].includes(status)) {
      return res.status(400).json({
        success: false,
        error: 'status must be pending, done, or skipped',
      })
    }

    const result = await PlannerService.updateTaskStatus(req.params.id, phaseId, taskId, status)
    res.json({ success: true, data: result })
  } catch (error: any) {
    logger.error('Planner update task error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Delete Plan ────────────────────────────────────────────────
// DELETE /api/builder/planner/:id

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const plan = await BuilderPlan.findById(req.params.id)
    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' })
    }
    await BuilderPlan.delete(req.params.id)
    res.json({ success: true })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Regenerate Diagrams ────────────────────────────────────────
// POST /api/builder/planner/:id/diagrams
// Re-generates Mermaid diagrams from the stored recommendation.

router.post('/:id/diagrams', async (req: Request, res: Response) => {
  try {
    const plan = await BuilderPlan.findById(req.params.id) as any
    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' })
    }

    if (!plan.recommendation) {
      return res.status(400).json({ success: false, error: 'Plan has no recommendation data' })
    }

    const rec = plan.recommendation
    const erdDiagram = PlannerService.generateERD(rec.suggestedModels, rec.moduleConfig.code)
    const workflowDiagram = PlannerService.generateWorkflowDiagram(rec.suggestedWorkflows)
    const userJourneyDiagram = PlannerService.generateUserJourney(rec, plan.requirement || '')

    await BuilderPlan.update(req.params.id, {
      erdDiagram,
      workflowDiagram,
      userJourneyDiagram,
    })

    res.json({
      success: true,
      data: { erdDiagram, workflowDiagram, userJourneyDiagram },
    })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Start Building from Plan ───────────────────────────────────
// POST /api/builder/planner/:id/build
// Creates a conversation + project pre-filled from the plan's recommendation,
// then links them back to the plan.

router.post('/:id/build', async (req: Request, res: Response) => {
  try {
    const plan = await BuilderPlan.findById(req.params.id) as any
    if (!plan) {
      return res.status(404).json({ success: false, error: 'Plan not found' })
    }

    if (!plan.recommendation) {
      return res.status(400).json({ success: false, error: 'Plan has no recommendation' })
    }

    // Use the copilot scaffold flow
    const { CoPilotAnalyzer } = await import('../services/CoPilotAnalyzer')
    const { BuilderConversation } = await import('../models/BuilderConversation.model')
    const { BuilderProject } = await import('../models/BuilderProject.model')
    const { ModelRegistry } = await import('@buildlish/core')

    const rec = plan.recommendation
    const { moduleConfig, suggestedModels, suggestedWorkflows, suggestedMenus, suggestedDependencies } = rec

    // Build agent context
    const agentContext = {
      projectCode: moduleConfig.code,
      models: suggestedModels.map((m: any) => ({
        className: m.className,
        tableName: m.tableName,
        fields: Object.fromEntries(
          m.fields.map((f: any) => [
            f.name,
            {
              type: f.type,
              required: f.required,
              ...(f.reference ? { reference: { table: f.reference, field: 'id' } } : {}),
              ...(f.enum ? { enum: f.enum } : {}),
            },
          ])
        ),
      })),
      views: [],
      menus: [],
      actions: [],
      dataFiles: [],
      viewExtensions: [],
      modelExtensions: [],
      routes: [],
      crons: [],
      decisions: [`Built from plan: ${plan.name}`],
      existingModules: [],
      existingModels: Array.from(ModelRegistry.getAllModels().keys()),
    }

    const conversation = await BuilderConversation.create({
      title: moduleConfig.name,
      description: moduleConfig.description,
      status: 'active',
      agentContext,
      messageCount: 0,
      totalTokens: 0,
    }) as any

    const project = await BuilderProject.create({
      name: moduleConfig.name,
      code: moduleConfig.code,
      description: moduleConfig.description,
      status: 'draft',
      targetType: 'new_module',
      conversationId: conversation.id,
      moduleConfig: { icon: moduleConfig.icon, color: moduleConfig.color, category: moduleConfig.category },
      manifest: { name: moduleConfig.name, code: moduleConfig.code, version: '1.0.0', description: moduleConfig.description },
    }) as any

    await BuilderConversation.update(conversation.id, { projectId: project.id })

    // Link plan to project and conversation
    await BuilderPlan.update(req.params.id, {
      projectId: project.id,
      conversationId: conversation.id,
      status: 'in_progress',
    })

    res.json({
      success: true,
      data: {
        planId: plan.id,
        projectId: project.id,
        conversationId: conversation.id,
      },
    })
  } catch (error: any) {
    logger.error('Planner build error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

export { router as plannerRoutes }
