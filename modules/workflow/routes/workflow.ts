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

export { router as workflowRoutes }
