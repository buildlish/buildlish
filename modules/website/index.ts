import { logger, Express } from '@buildlish/core'

// Export all models
export * from './models'

// Module initialization
export class WebsiteModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🌐 Initializing Website module...')

      const { registerWebsiteModels } = await import('./models/index.js')
      await registerWebsiteModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Website module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Website module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) {
      return
    }

    if (!this.initialized) {
      await this.initialize()
    }

    try {
      logger.info('🌐 Generating Website module APIs...')

      const { ApiRouter } = await import('@buildlish/core')

      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true
      })

      // Register schema + public form submit routes
      this.registerSchemaRoutes(app)

      // Register AI generation routes
      this.registerAIRoutes(app)

      // Register sandbox / export / automation routes
      this.registerRuntimeRoutes(app)

      this.apisGenerated = true
      logger.info('✅ Website module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Website module APIs', error)
      throw error
    }
  }

  /**
   * Expose model schemas for dynamic form rendering.
   *  GET  /api/schema/:model          → returns field definitions
   *  GET  /api/schema                 → lists all available models
   *  POST /api/public/submit/:model   → public form submit to any model
   */
  private static registerSchemaRoutes(app: Express): void {
    const { ModelRegistry } = require('@buildlish/core')

    // List all model names
    app.get('/api/schema', (req: any, res: any) => {
      try {
        const models = ModelRegistry.getAllModels()
        const list: { name: string; tableName: string; fieldCount: number }[] = []

        for (const [tableName, modelClass] of models) {
          const schema = (modelClass as any).schema || {}
          list.push({
            name: tableName,
            tableName,
            fieldCount: Object.keys(schema).length,
          })
        }

        res.json({ success: true, data: list })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Get schema for a specific model
    app.get('/api/schema/:model', async (req: any, res: any) => {
      try {
        const modelName = req.params.model
        const models = ModelRegistry.getAllModels()

        let modelClass: any = models.get(modelName)
        if (!modelClass) {
          for (const [tableName, cls] of models) {
            if (
              tableName.toLowerCase() === modelName.toLowerCase() ||
              (cls as any).name?.toLowerCase() === modelName.toLowerCase()
            ) {
              modelClass = cls
              break
            }
          }
        }

        if (!modelClass) {
          return res.status(404).json({ success: false, error: `Model "${modelName}" not found` })
        }

        const schema = modelClass.schema || {}
        const relations = modelClass.relations || {}

        const fields: Record<string, any> = {}
        for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
          if (['id', 'createdAt', 'updatedAt', 'deletedAt', 'created_at', 'updated_at', 'deleted_at', 'created_by', 'updated_by', 'tenant_id'].includes(fieldName)) {
            continue
          }

          const fieldInfo: any = {
            type: def.type,
            required: def.required || false,
            label: fieldName.replace(/([A-Z])/g, ' $1').replace(/^./, (s: string) => s.toUpperCase()).replace(/_/g, ' '),
          }

          if (def.length) fieldInfo.maxLength = def.length
          if (def.default !== undefined && typeof def.default !== 'function' && !String(def.default).includes('(')) {
            fieldInfo.default = def.default
          }
          if (def.enum) fieldInfo.options = def.enum
          if (def.enumName) fieldInfo.enumName = def.enumName
          if (def.precision) fieldInfo.precision = def.precision
          if (def.scale) fieldInfo.scale = def.scale
          if (def.unique) fieldInfo.unique = true
          if (def.reference) {
            fieldInfo.reference = {
              table: def.reference.table,
              field: def.reference.field || 'id',
            }
          }
          if (def.array) {
            fieldInfo.array = true
            fieldInfo.arrayType = def.arrayType
          }

          fields[fieldName] = fieldInfo
        }

        const relationInfo: Record<string, any> = {}
        for (const [relName, relDef] of Object.entries(relations) as [string, any][]) {
          relationInfo[relName] = {
            type: relDef.type,
            model: relDef.model,
            foreignKey: relDef.foreignKey,
          }
        }

        const referenceOptions: Record<string, any[]> = {}
        for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
          if (def.reference?.table) {
            const refModel = models.get(def.reference.table)
            if (refModel) {
              try {
                const records = await (refModel as any).findAll({ limit: 200, select: ['id', 'name', 'code'] })
                referenceOptions[fieldName] = records.map((r: any) => ({
                  value: r.id,
                  label: r.name || r.code || r.id,
                }))
              } catch {
                // Skip if reference model can't be queried
              }
            }
          }
        }

        res.json({
          success: true,
          data: {
            model: modelClass.getTableName(),
            className: modelClass.name,
            fields,
            relations: relationInfo,
            referenceOptions,
          },
        })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Public form submission endpoint
    app.post('/api/public/submit/:model', async (req: any, res: any) => {
      try {
        const modelName = req.params.model
        const models = ModelRegistry.getAllModels()

        let modelClass: any = models.get(modelName)
        if (!modelClass) {
          for (const [tableName, cls] of models) {
            if (
              tableName.toLowerCase() === modelName.toLowerCase() ||
              (cls as any).name?.toLowerCase() === modelName.toLowerCase()
            ) {
              modelClass = cls
              break
            }
          }
        }

        if (!modelClass) {
          return res.status(404).json({ success: false, error: `Model "${modelName}" not found` })
        }

        const data = req.body
        const record = await modelClass.create(data)

        // Dispatch automation event — best-effort, never blocks the response
        try {
          const { AutomationEngine } = await import('./services/AutomationEngine.js')
          if (modelName === 'web_form_submissions' || modelName === 'WebFormSubmission') {
            await AutomationEngine.ingest({
              type: 'form_submitted',
              formId: data?.formId,
              submissionId: record.id,
              data: data?.data ?? data,
              projectId: data?.projectId,
            })
          } else {
            await AutomationEngine.ingest({
              type: 'model_event',
              model: modelName,
              event: 'created',
              recordId: record.id,
              data: record,
              projectId: data?.projectId,
            })
          }
        } catch { /* automations are best-effort */ }

        res.status(201).json({ success: true, data: record })
      } catch (error: any) {
        logger.error(`Public form submit error for ${req.params.model}:`, error)
        res.status(400).json({ success: false, error: error.message })
      }
    })

    logger.info('  Schema API: GET /api/schema, GET /api/schema/:model')
    logger.info('  Public submit: POST /api/public/submit/:model')
  }

  /**
   * Studio-facing endpoints that wrap WebAIService.
   *  POST /api/website/ai/generate-section  → run an AI generation
   *  POST /api/website/ai/generations/:id/accept  → mark a generation accepted
   *  POST /api/website/ai/generations/:id/reject  → mark a generation rejected
   */
  private static registerAIRoutes(app: Express): void {
    app.post('/api/website/ai/generate-section', async (req: any, res: any) => {
      try {
        const { WebAIService } = await import('./services/WebAIService.js')
        const out = await WebAIService.generateSection({
          prompt: req.body?.prompt,
          pageId: req.body?.pageId,
          projectId: req.body?.projectId,
          parentNodeId: req.body?.parentNodeId ?? null,
          providerId: req.body?.providerId,
          modelName: req.body?.modelName,
          userId: req.body?.userId ?? req.user?.id,
          persist: req.body?.persist !== false,
        })
        res.status(out.status === 'completed' ? 200 : 400).json({ success: out.status === 'completed', data: out })
      } catch (error: any) {
        logger.error('AI generate-section error', error)
        res.status(500).json({ success: false, error: error.message })
      }
    })

    app.post('/api/website/ai/generations/:id/accept', async (req: any, res: any) => {
      try {
        const { WebAIService } = await import('./services/WebAIService.js')
        await WebAIService.markGeneration(req.params.id, true)
        res.json({ success: true })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    app.post('/api/website/ai/generations/:id/reject', async (req: any, res: any) => {
      try {
        const { WebAIService } = await import('./services/WebAIService.js')
        await WebAIService.markGeneration(req.params.id, false)
        res.json({ success: true })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    logger.info('  AI: POST /api/website/ai/generate-section')
    logger.info('  AI: POST /api/website/ai/generations/:id/accept')
    logger.info('  AI: POST /api/website/ai/generations/:id/reject')
  }

  /**
   * Endpoints for sandbox (E2B), site export, and automation dispatch.
   */
  private static registerRuntimeRoutes(app: Express): void {
    // ── Sandboxes ──
    app.post('/api/website/sandboxes', async (req: any, res: any) => {
      try {
        const { SandboxService } = await import('./services/SandboxService.js')
        const row = await SandboxService.createForProject({
          projectId: req.body?.projectId,
          name: req.body?.name,
          template: req.body?.template,
          ttlSeconds: req.body?.ttlSeconds,
          companyId: req.body?.companyId,
        })
        res.status(202).json({ success: true, data: row })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    app.post('/api/website/sandboxes/:id/materialize', async (req: any, res: any) => {
      try {
        const { SandboxService } = await import('./services/SandboxService.js')
        await SandboxService.materialize(req.params.id)
        res.json({ success: true })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    app.post('/api/website/sandboxes/:id/patch-file', async (req: any, res: any) => {
      try {
        const { SandboxService } = await import('./services/SandboxService.js')
        await SandboxService.patchFile(req.params.id, req.body?.path, req.body?.content)
        res.json({ success: true })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    app.delete('/api/website/sandboxes/:id', async (req: any, res: any) => {
      try {
        const { SandboxService } = await import('./services/SandboxService.js')
        await SandboxService.destroy(req.params.id)
        res.json({ success: true })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // ── Site Exports ──
    app.post('/api/website/exports', async (req: any, res: any) => {
      try {
        const { SiteExporter } = await import('./services/SiteExporter.js')
        const job = await SiteExporter.queue({
          projectId: req.body?.projectId,
          exportType: req.body?.exportType ?? 'nextjs',
          userId: req.body?.userId ?? req.user?.id,
          options: req.body?.options,
        })
        res.status(202).json({ success: true, data: job })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // ── Automation dispatch ──
    app.post('/api/website/automations/dispatch', async (req: any, res: any) => {
      try {
        const { AutomationEngine } = await import('./services/AutomationEngine.js')
        const result = await AutomationEngine.ingest(req.body?.event)
        res.json({ success: true, data: result })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // ── Code component compile-on-demand ──
    app.post('/api/website/code-components/:id/compile', async (req: any, res: any) => {
      try {
        const { CodeCompiler } = await import('./services/CodeCompiler.js')
        const result = await CodeCompiler.compile(req.params.id)
        res.status(result.ok ? 200 : 400).json({ success: result.ok, data: result })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    logger.info('  Sandbox: POST /api/website/sandboxes  ·  POST /:id/materialize  ·  POST /:id/patch-file  ·  DELETE /:id')
    logger.info('  Export:  POST /api/website/exports')
    logger.info('  Automations: POST /api/website/automations/dispatch')
    logger.info('  Code components: POST /api/website/code-components/:id/compile')
  }

  static async seed(): Promise<void> {
    logger.info('🌐 Seeding website module data...')
    // App, menus, views, blocks, themes, and project are seeded by ModuleLoader from manifest.json + data/
    logger.info('✅ Website module data seeded successfully')
  }
}
