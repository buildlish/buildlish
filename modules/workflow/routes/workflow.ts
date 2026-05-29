import { Router, Request, Response } from 'express'
import { logger } from '@buildlish/core'

const router = Router()

// Manual execute endpoint
router.post('/execute/:code', async (req: Request, res: Response) => {
  try {
    const { Workflow } = await import('../models/Workflow.model')
    const { WorkflowExecutor } = await import('../src/WorkflowExecutor')

    const wf = await (Workflow as any).findOne({ code: req.params.code })
    if (!wf) return res.status(404).json({ success: false, error: 'Workflow not found' })
    if (wf.status !== 'active' && wf.status !== 'draft') {
      return res.status(400).json({ success: false, error: 'Workflow is not active' })
    }

    const result = await WorkflowExecutor.execute(wf.id, req.body || {}, 'manual', {
      userId: (req as any).userId,
    })

    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Webhook receiver
router.all('/webhook/:path', async (req: Request, res: Response) => {
  try {
    const { Workflow } = await import('../models/Workflow.model')
    const { WorkflowExecutor } = await import('../src/WorkflowExecutor')

    const wf = await (Workflow as any).findOne({
      triggerType: 'webhook',
      status: 'active',
    })

    // Find workflow where triggerConfig.path matches
    // For now, match by webhook path in triggerConfig
    if (!wf) return res.status(404).json({ error: 'No active webhook workflow found' })

    const inputData = {
      method: req.method,
      headers: req.headers,
      body: req.body,
      query: req.query,
      path: req.params.path,
    }

    const result = await WorkflowExecutor.execute(wf.id, inputData, 'webhook')
    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// List available node types
router.get('/node-types', async (_req: Request, res: Response) => {
  try {
    const { NodeRegistry } = await import('../src/NodeRegistry')
    res.json({ success: true, data: NodeRegistry.toSchema() })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// Get execution details with node-level data
router.get('/execution/:id/nodes', async (req: Request, res: Response) => {
  try {
    const { WorkflowNodeExecution } = await import('../models/WorkflowNodeExecution.model')
    const result = await (WorkflowNodeExecution as any).findAll({
      where: { executionId: req.params.id },
      orderBy: [{ field: 'startedAt', direction: 'asc' }],
    })
    res.json({ success: true, data: result.data || result })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ── Approval decision endpoints ─────────────────────────────────────

router.post('/approval/:id/decide', async (req: Request, res: Response) => {
  try {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    const result = await ApprovalEngine.decide(req.params.id, {
      decision: req.body.decision,
      comment: req.body.comment,
      decidedByUserId: (req as any).userId || req.body.userId,
      lineDecisions: req.body.lineDecisions,
    })
    res.json({ success: true, data: result })
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message })
  }
})

router.post('/approval/:id/delegate', async (req: Request, res: Response) => {
  try {
    const { ApprovalEngine } = await import('../src/ApprovalEngine')
    await ApprovalEngine.delegate(req.params.id, {
      toUserId: req.body.toUserId,
      comment: req.body.comment,
      byUserId: (req as any).userId,
      until: req.body.until,
    })
    res.json({ success: true })
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message })
  }
})

router.get('/approvals/inbox', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId || req.query.userId
    if (!userId) return res.status(400).json({ success: false, error: 'userId required' })
    const { db } = await import('@buildlish/core')
    const rows = await db.getMany<any>(
      `SELECT * FROM workflow_approvals
       WHERE decision = 'pending'
         AND assigneeuserids::jsonb @> $1::jsonb
       ORDER BY dueat ASC NULLS LAST, created_at DESC
       LIMIT 200`,
      [JSON.stringify([userId])],
    )
    res.json({ success: true, data: rows })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ── State machine transition endpoint ───────────────────────────────

router.post('/:model/:id/transition', async (req: Request, res: Response) => {
  try {
    const { ModelRegistry } = await import('@buildlish/core')
    const { evaluateBool } = await import('../src/ExpressionEngineV2')
    const { AuditLogger } = await import('../src/AuditLogger')

    const { model, id } = req.params
    const { to, comment, params } = req.body

    const r = ModelRegistry as any
    let ModelClass: any = r.get?.(model) || r.get?.(model.toLowerCase()) || null
    if (!ModelClass && typeof r.getAll === 'function') {
      const all = r.getAll()
      const iter = all instanceof Map ? all.values() : all
      for (const m of iter) if (m?.name === model) { ModelClass = m; break }
    }
    if (!ModelClass) return res.status(404).json({ success: false, error: `Unknown model "${model}"` })

    const record = await ModelClass.findById(id)
    if (!record) return res.status(404).json({ success: false, error: 'Record not found' })

    const wfDef = ModelClass.workflow
    if (!wfDef) return res.status(409).json({ success: false, error: `Model "${model}" has no workflow` })

    const field = wfDef.field || 'status'
    const fromState = record[field]
    const transitions: any[] = wfDef.transitions || []
    const matching = transitions.find((t: any) => {
      const from = Array.isArray(t.from) ? t.from : [t.from]
      return from.includes(fromState) && t.to === to
    })

    const override = req.headers['x-buildlish-override']
    if (!matching && !override) {
      return res.status(422).json({ success: false, error: `Illegal transition: ${fromState} → ${to}` })
    }

    const ctx = {
      record,
      old_record: record,
      user: (req as any).userId ? { id: (req as any).userId } : null,
      now: new Date().toISOString(),
      trigger: { params },
    }

    if (matching?.guard && !override) {
      const ok = evaluateBool(String(matching.guard), ctx)
      if (!ok) return res.status(422).json({ success: false, error: `Guard failed for ${fromState} → ${to}` })
    }

    await ModelClass.update(id, { [field]: to, ...(params || {}) })

    if (wfDef.onTransition && typeof ModelClass[wfDef.onTransition] === 'function') {
      try {
        await ModelClass[wfDef.onTransition](id, { from: fromState, to, by: (req as any).userId })
      } catch { /* hook failure doesn't roll back state */ }
    }

    await AuditLogger.log({
      eventType: override ? 'override_applied' : 'state_transition',
      subjectModel: model,
      subjectId: id,
      actorUserId: (req as any).userId || null,
      fromState,
      toState: to,
      payload: { reason: comment, overrideHeader: override || null },
      chatter: { body: `[Workflow] Status changed: **${fromState}** → **${to}**${comment ? `\nReason: ${comment}` : ''}` },
    })

    res.json({ success: true, data: { id, fromState, toState: to } })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ── Templates ───────────────────────────────────────────────────────

router.get('/templates', async (req: Request, res: Response) => {
  try {
    const { TemplateInstaller } = await import('../src/TemplateInstaller')
    const { industry, domain, source } = req.query as Record<string, string>
    const rows = await TemplateInstaller.list({ industry, domain, source })
    res.json({ success: true, data: rows })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

router.post('/templates/:id/install', async (req: Request, res: Response) => {
  try {
    const { TemplateInstaller } = await import('../src/TemplateInstaller')
    const wf = await TemplateInstaller.install(req.params.id!, {
      workflowCode: req.body.workflowCode,
      workflowName: req.body.workflowName,
      parameters: req.body.parameters || {},
    })
    res.json({ success: true, data: { id: wf.id, code: wf.code, name: wf.name } })
  } catch (error: any) {
    res.status(400).json({ success: false, error: error.message })
  }
})

export { router as workflowRoutes }
