import { Router, Request, Response } from 'express'
import { logger, ModelRegistry, ModuleLoader } from '@buildlish/core'
import { AgentOrchestrator } from '../services/AgentOrchestrator'
import { AIProviderService } from '../services/AIProviderService'
import { ModuleScaffolder } from '../services/ModuleScaffolder'
import { BuilderConversation } from '../models/BuilderConversation.model'
import { BuilderProject } from '../models/BuilderProject.model'
import { BuilderArtifact } from '../models/BuilderArtifact.model'
import { BuilderProvider } from '../models/BuilderProvider.model'

const router = Router()
const orchestrator = new AgentOrchestrator()

// ─── SSE Streaming Chat ───────────────────────────────────────

router.post('/chat', async (req: Request, res: Response) => {
  try {
    const { conversationId, message, providerId } = req.body

    if (!conversationId || !message) {
      return res.status(400).json({ error: 'conversationId and message are required' })
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')

    // Disable compression buffering for this SSE stream
    if (typeof (res as any).flush === 'function') {
      // noop — we'll flush below
    }

    // Stream chunks — flush after each write so the client sees them immediately
    for await (const chunk of orchestrator.processMessageStream(conversationId, message, providerId)) {
      const data = JSON.stringify(chunk)
      res.write(`data: ${data}\n\n`)
      if (typeof (res as any).flush === 'function') (res as any).flush()
    }

    res.write(`data: [DONE]\n\n`)
    if (typeof (res as any).flush === 'function') (res as any).flush()
    res.end()
  } catch (error: any) {
    logger.error('Chat stream error:', error)
    if (!res.headersSent) {
      res.status(500).json({ error: error.message })
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`)
      res.end()
    }
  }
})

// ─── Non-Streaming Chat (Sync) ────────────────────────────────

router.post('/chat/sync', async (req: Request, res: Response) => {
  try {
    const { conversationId, message, providerId } = req.body

    if (!conversationId || !message) {
      return res.status(400).json({ error: 'conversationId and message are required' })
    }

    const result = await orchestrator.processMessage(conversationId, message, providerId)
    res.json({ success: true, data: result })
  } catch (error: any) {
    logger.error('Chat sync error:', error)
    res.status(500).json({ error: error.message })
  }
})

// ─── Deploy Project ───────────────────────────────────────────

router.post('/projects/:id/deploy', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id
    const result = await ModuleScaffolder.deploy(req.params.id, userId)
    res.json(result)
  } catch (error: any) {
    logger.error('Deploy error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Rollback Deployment ──────────────────────────────────────

router.post('/deployments/:id/rollback', async (req: Request, res: Response) => {
  try {
    const result = await ModuleScaffolder.rollback(req.params.id)
    res.json(result)
  } catch (error: any) {
    logger.error('Rollback error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Preview Project Artifacts ────────────────────────────────

router.get('/projects/:id/preview', async (req: Request, res: Response) => {
  try {
    const artifacts = await BuilderArtifact.findAll({
      where: { projectId: req.params.id },
    })
    const project = await BuilderProject.findById(req.params.id)
    res.json({ success: true, data: { project, artifacts } })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// ─── Test Provider Connection ─────────────────────────────────

router.post('/providers/:id/test', async (req: Request, res: Response) => {
  try {
    const provider = await AIProviderService.getProvider(req.params.id)
    const valid = await provider.validateConnection()
    res.json({ success: true, data: { connected: valid, provider: provider.providerName } })
  } catch (error: any) {
    res.json({ success: false, data: { connected: false, error: error.message } })
  }
})

// ─── Get Rich Metadata (Models + Modules + Apps) ─────────────

router.get('/metadata', async (_req: Request, res: Response) => {
  try {
    // Models with full schema
    const models = Array.from(ModelRegistry.getAllModels().entries()).map(([tableName, ModelClass]) => ({
      tableName,
      className: ModelClass.name,
      fields: Object.entries((ModelClass as any).schema || {}).map(([name, def]: [string, any]) => ({
        name,
        type: def.type,
        required: !!def.required,
        reference: def.reference ? { table: def.reference.table } : undefined,
        enum: def.enum,
      })),
    }))

    // Loaded modules
    const loader = ModuleLoader.getInstance()
    const modules = loader.getLoadedModules()
      .filter((m: any) => m.status !== 'failed')
      .map((m: any) => ({
        code: m.manifest.code,
        name: m.manifest.name,
        description: m.manifest.description,
        category: m.manifest.category,
        icon: m.manifest.app?.icon,
        color: m.manifest.app?.color,
      }))

    // Active apps from modules table (modules with icon = has app UI)
    const ModuleDb = ModelRegistry.get('modules')
    const apps = ModuleDb
      ? await ModuleDb.findAll({ where: { status: 'installed', isActive: true }, orderBy: ['sequence'] })
      : []

    res.json({ success: true, data: { models, modules, apps } })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// ─── Get System Context ───────────────────────────────────────

router.get('/context', async (_req: Request, res: Response) => {
  try {
    const models = Array.from(ModelRegistry.getAllModels().keys())
    const providers = await BuilderProvider.findAll({ where: { isActive: true } })

    res.json({
      success: true,
      data: {
        existingModels: models,
        fieldTypes: [
          'string', 'text', 'html', 'integer', 'decimal', 'float', 'money',
          'boolean', 'date', 'time', 'timestamptz',
          'email', 'phone', 'url', 'uuid', 'enum',
          'jsonb', 'json', 'password', 'color', 'slug', 'file', 'rating',
        ],
        viewFieldTypes: [
          'string', 'text', 'html', 'integer', 'decimal', 'float', 'money',
          'boolean', 'date', 'time', 'timestamptz',
          'email', 'phone', 'url', 'many2one', 'enum',
          'jsonb', 'json', 'password', 'color', 'slug', 'file', 'rating', 'uuid',
        ],
        providers,
      },
    })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// ─── Create Conversation Shortcut ─────────────────────────────

router.post('/conversations', async (req: Request, res: Response) => {
  try {
    const { title, providerId } = req.body
    const conversation = await BuilderConversation.create({
      title: title || 'New Conversation',
      status: 'active',
      providerId,
      agentContext: {
        models: [],
        views: [],
        menus: [],
        decisions: [],
        existingModules: [],
        existingModels: Array.from(ModelRegistry.getAllModels().keys()),
      },
    })
    res.json({ success: true, data: conversation })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

// ─── Delete Conversation ─────────────────────────────────────

router.delete('/conversations/:id', async (req: Request, res: Response) => {
  try {
    const conversation = await BuilderConversation.findById(req.params.id)
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' })
    }
    // Messages are CASCADE deleted via FK
    await BuilderConversation.delete(req.params.id)
    res.json({ success: true })
  } catch (error: any) {
    logger.error('Delete conversation error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Rename Conversation ─────────────────────────────────────

router.patch('/conversations/:id', async (req: Request, res: Response) => {
  try {
    const { title } = req.body
    if (!title?.trim()) {
      return res.status(400).json({ success: false, error: 'title is required' })
    }
    const conversation = await BuilderConversation.findById(req.params.id)
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' })
    }
    await BuilderConversation.update(req.params.id, { title: title.trim() })
    res.json({ success: true })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Conversation Artifacts ──────────────────────────────────

router.get('/conversations/:id/artifacts', async (req: Request, res: Response) => {
  try {
    const artifacts = await BuilderArtifact.findAll({
      where: { conversationId: req.params.id },
      orderBy: ['created_at'],
    })
    res.json({ success: true, data: artifacts })
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Deploy from Conversation ────────────────────────────────

router.post('/conversations/:id/deploy', async (req: Request, res: Response) => {
  try {
    const userId = (req as any).user?.id
    const conversation = await BuilderConversation.findById(req.params.id) as any
    if (!conversation) {
      return res.status(404).json({ success: false, error: 'Conversation not found' })
    }

    const projectCode = conversation.agentContext?.projectCode
    if (!projectCode) {
      return res.status(400).json({ success: false, error: 'No module has been generated in this conversation yet. Chat with the AI to generate a module first.' })
    }

    // Find project by code
    const project = await BuilderProject.findOne({ code: projectCode }) as any
    if (!project) {
      return res.status(404).json({ success: false, error: `Project "${projectCode}" not found.` })
    }

    const result = await ModuleScaffolder.deploy(project.id, userId)
    res.json(result)
  } catch (error: any) {
    logger.error('Deploy from conversation error:', error)
    res.status(500).json({ success: false, error: error.message })
  }
})

// ─── Approval Workflow Templates ─────────────────────────────

router.get('/templates/workflows', async (_req: Request, res: Response) => {
  try {
    const { approvalTemplates } = await import('../data/approval_templates')
    res.json({ success: true, data: approvalTemplates })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

router.get('/templates/workflows/:code', async (req: Request, res: Response) => {
  try {
    const { approvalTemplates } = await import('../data/approval_templates')
    const template = approvalTemplates.find(t => t.code === req.params.code)
    if (!template) {
      return res.status(404).json({ success: false, error: 'Template not found' })
    }
    res.json({ success: true, data: template })
  } catch (error: any) {
    res.status(500).json({ error: error.message })
  }
})

export { router as builderRoutes }
