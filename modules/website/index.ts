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

        res.status(201).json({ success: true, data: record })
      } catch (error: any) {
        logger.error(`Public form submit error for ${req.params.model}:`, error)
        res.status(400).json({ success: false, error: error.message })
      }
    })

    logger.info('  Schema API: GET /api/schema, GET /api/schema/:model')
    logger.info('  Public submit: POST /api/public/submit/:model')
  }

  static async seed(): Promise<void> {
    logger.info('🌐 Seeding website module data...')
    // App, menus, views, blocks, themes, and project are seeded by ModuleLoader from manifest.json + data/
    logger.info('✅ Website module data seeded successfully')
  }
}
