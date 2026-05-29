import { Router } from 'express'
import { AutomationsService } from '../services/AutomationsService'

/**
 * /api/automations
 *
 *   POST /api/automations/embed-token       { tenantId, userId, ... } → { token }
 *   GET  /api/automations/pieces            list pieces published by Buildlish modules
 *   POST /api/automations/run-action        invoked by Activepieces during a flow run:
 *                                           { piece, action, inputs, tenantId, userId }
 *   GET  /api/automations/health            remote reachability + mode
 *
 * The `run-action` endpoint is what makes Buildlish actions appear in
 * the customer's automations: when their flow uses a Buildlish piece,
 * Activepieces POSTs here to execute it against Buildlish data.
 */
export function createAutomationsRouter(): Router {
  const r = Router()

  r.post('/embed-token', async (req, res) => {
    const body = (req.body ?? {}) as {
      tenantId?: string
      userId?: string
      projectExternalId?: string
      firstName?: string
      lastName?: string
      ttlSeconds?: number
    }
    if (!body.tenantId || !body.userId) {
      res.status(400).json({ error: 'tenantId and userId are required' })
      return
    }
    try {
      const token = await AutomationsService.issueEmbedToken({
        tenantId: body.tenantId,
        userId: body.userId,
        projectExternalId: body.projectExternalId || body.tenantId,
        firstName: body.firstName,
        lastName: body.lastName,
        ttlSeconds: body.ttlSeconds,
      })
      res.json({ token })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  r.get('/pieces', (_req, res) => {
    res.json({
      pieces: AutomationsService.listPieces().map((p) => ({
        name: p.name,
        displayName: p.displayName,
        description: p.description,
        iconUrl: p.iconUrl,
        triggers: p.triggers.map(({ handler: _h, ...rest }: any) => rest),
        actions: p.actions.map(({ handler: _h, ...rest }) => rest),
      })),
    })
  })

  r.post('/run-action', async (req, res) => {
    const { piece, action, inputs, tenantId, userId } = (req.body ?? {}) as {
      piece?: string
      action?: string
      inputs?: Record<string, unknown>
      tenantId?: string
      userId?: string
    }
    if (!piece || !action || !tenantId) {
      res.status(400).json({ error: 'piece, action and tenantId are required' })
      return
    }
    try {
      const out = await AutomationsService.invokeAction(piece, action, inputs ?? {}, {
        tenantId,
        userId,
      })
      res.json({ result: out })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  r.get('/health', async (_req, res) => {
    res.json(await AutomationsService.healthcheck())
  })

  // Activepieces calls this when a flow run finishes, so we can update
  // the canonical WorkflowExecution row. Body: { executionId, status,
  // output?, error?, nodeId? }
  r.post('/execution-callback', async (req, res) => {
    const { executionId, status, output, error, nodeId } = (req.body ?? {}) as {
      executionId?: string
      status?: 'success' | 'failed'
      output?: unknown
      error?: string
      nodeId?: string
    }
    if (!executionId || (status !== 'success' && status !== 'failed')) {
      res.status(400).json({ error: 'executionId + status ∈ {success, failed} required' })
      return
    }
    try {
      await AutomationsService._completeExecution(executionId, { status, output, error, nodeId })
      res.json({ ok: true })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  // Recent executions for one workflow — drives the "Runs" tab in the
  // automation detail page.
  r.get('/workflows/:workflowId/executions', async (req, res) => {
    const limit = Math.min(parseInt(String(req.query.limit ?? '20'), 10) || 20, 200)
    try {
      const runs = await AutomationsService.listExecutions(req.params.workflowId, limit)
      res.json({ runs })
    } catch (err) {
      res.status(500).json({ error: (err as Error).message })
    }
  })

  return r
}
