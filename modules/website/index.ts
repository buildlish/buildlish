import { logger } from '@tedred/core'
import { Express } from 'express'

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

      // Register all website models
      const { registerWebsiteModels } = await import('./models/index.js')
      await registerWebsiteModels()

      // Create tables automatically
      const { BaseModel } = await import('@tedred/core')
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

      const { AutoApiGenerator } = await import('@tedred/core')

      await AutoApiGenerator.generateAllApis(app, {
        prefix: '/api',
        enableCors: true,
        enableValidation: true,
        enableAuth: false,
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
    const { ModelRegistry } = require('@tedred/core')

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

        // Resolve model by table name, PascalCase, or lowercase
        let modelClass: any = models.get(modelName)
        if (!modelClass) {
          // Try lowercase/plural resolution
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

        // Build field definitions for form rendering
        const fields: Record<string, any> = {}
        for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
          // Skip internal/auto fields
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

        // Include relation info
        const relationInfo: Record<string, any> = {}
        for (const [relName, relDef] of Object.entries(relations) as [string, any][]) {
          relationInfo[relName] = {
            type: relDef.type,
            model: relDef.model,
            foreignKey: relDef.foreignKey,
          }
        }

        // Fetch options for reference fields (select dropdowns)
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

    // Public form submission endpoint — creates a record in any target model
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

    await this.seedApps()
    await this.seedMenus()
    await this.seedViews()
    await this.seedDefaultBlocks()
    await this.seedDefaultTheme()

    logger.info('✅ Website module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found in registry, skipping website app seed')
      return
    }

    const upsertApp = async (data: any) => {
      try {
        const existing = await AppModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) {
          return await AppModel.create(data)
        }
        const record = existing[0] as any
        await AppModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch (e) {
        return null
      }
    }

    await upsertApp({
      name: 'Website', code: 'website', icon: 'globe', color: '#10b981',
      module: 'website', sequence: 20, status: 'active', category: 'Website',
      description: 'Build and manage your public-facing website'
    })
  }

  private static async seedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!MenuModel) {
      logger.warn('Menu model not found in registry, skipping website menu seed')
      return
    }

    // Find the Website app
    let websiteApp: any = null
    if (AppModel) {
      try {
        const apps = await AppModel.findAll({ where: { code: 'website' }, limit: 1 })
        websiteApp = apps[0] || null
      } catch (e) {}
    }
    const appId = websiteApp?.id || null

    const upsertMenu = async (data: any) => {
      try {
        const existing = await MenuModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) {
          return await MenuModel.create(data)
        }
        const record = existing[0] as any
        await MenuModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch (e) {
        return null
      }
    }

    // ── Category: Content ──
    const contentGroup = await upsertMenu({
      name: 'Content', code: 'website_content', sequence: 10, level: 0,
      type: 'group', icon: 'file-text', is_active: true, app_id: appId,
      metadata: { defaultOpen: true }
    })

    const contentChildren = [
      { name: 'Pages', code: 'web_pages', model: 'WebPage', view_id: 'webpage.list', view_type: 'list', icon: 'layout', sequence: 1 },
      { name: 'Blocks', code: 'web_blocks', model: 'WebBlock', view_id: 'webblock.list', view_type: 'list', icon: 'puzzle', sequence: 2 },
      { name: 'Media', code: 'web_media', model: 'WebMedia', view_id: 'webmedia.list', view_type: 'list', icon: 'image', sequence: 3 },
    ]

    for (const child of contentChildren) {
      await upsertMenu({
        ...child,
        parent_id: (contentGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Design ──
    const designGroup = await upsertMenu({
      name: 'Design', code: 'website_design', sequence: 20, level: 0,
      type: 'group', icon: 'palette', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const designChildren = [
      { name: 'Themes', code: 'web_themes', model: 'WebTheme', view_id: 'webtheme.list', view_type: 'list', icon: 'paintbrush', sequence: 1 },
      { name: 'Navigation', code: 'web_navigations', model: 'WebNavigation', view_id: 'webnavigation.list', view_type: 'list', icon: 'navigation', sequence: 2 },
    ]

    for (const child of designChildren) {
      await upsertMenu({
        ...child,
        parent_id: (designGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Engagement ──
    const engagementGroup = await upsertMenu({
      name: 'Engagement', code: 'website_engagement', sequence: 30, level: 0,
      type: 'group', icon: 'message-square', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const engagementChildren = [
      { name: 'Forms', code: 'web_forms', model: 'WebForm', view_id: 'webform.list', view_type: 'list', icon: 'clipboard-list', sequence: 1 },
      { name: 'Submissions', code: 'web_form_submissions', model: 'WebFormSubmission', view_id: 'webformsubmission.list', view_type: 'list', icon: 'inbox', sequence: 2 },
    ]

    for (const child of engagementChildren) {
      await upsertMenu({
        ...child,
        parent_id: (engagementGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Settings ──
    const settingsGroup = await upsertMenu({
      name: 'Configuration', code: 'website_config', sequence: 40, level: 0,
      type: 'group', icon: 'settings', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    await upsertMenu({
      name: 'Domains', code: 'web_domains', model: 'WebDomain',
      view_id: 'webdomain.list', view_type: 'list', icon: 'link',
      sequence: 1, parent_id: (settingsGroup as any)?.id,
      app_id: appId, level: 1, type: 'menu', action_type: 'view', is_active: true,
    })
  }

  private static async seedViews(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ViewModel = ModelRegistry.getAllModels().get('views')
    if (!ViewModel) {
      logger.warn('View model not found in registry, skipping website view seed')
      return
    }

    const { allWebsiteViews } = await import('./views/index.js')

    let seeded = 0
    for (const viewData of allWebsiteViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
        seeded++
      } catch (e: any) {
        logger.error(`Failed to seed view "${viewData.id}": ${e.message || e}`)
      }
    }
    logger.info(`Seeded ${seeded}/${allWebsiteViews.length} website views`)
  }

  private static async seedDefaultBlocks(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const BlockModel = ModelRegistry.getAllModels().get('web_blocks')
    if (!BlockModel) {
      logger.warn('WebBlock model not found in registry, skipping default block seed')
      return
    }

    const defaultBlocks = [
      {
        name: 'Hero Section', code: 'hero-default', blockType: 'hero', category: 'marketing',
        description: 'A large banner section with headline, subtitle, and call-to-action button',
        isSystem: true, status: 'active',
        defaultProps: {
          headline: 'Welcome to Our Company',
          subtitle: 'We help businesses grow with innovative solutions',
          buttonText: 'Get Started',
          buttonUrl: '/contact',
          backgroundImage: '',
          alignment: 'center'
        },
        schema: {
          headline: { type: 'string', label: 'Headline' },
          subtitle: { type: 'string', label: 'Subtitle' },
          buttonText: { type: 'string', label: 'Button Text' },
          buttonUrl: { type: 'string', label: 'Button URL' },
          backgroundImage: { type: 'string', label: 'Background Image URL' },
          alignment: { type: 'select', label: 'Alignment', options: ['left', 'center', 'right'] }
        }
      },
      {
        name: 'Features Grid', code: 'features-default', blockType: 'features', category: 'content',
        description: 'A grid of feature cards with icons, titles, and descriptions',
        isSystem: true, status: 'active',
        defaultProps: {
          title: 'Our Features',
          subtitle: 'Everything you need to succeed',
          columns: 3,
          features: [
            { icon: 'zap', title: 'Fast', description: 'Lightning fast performance' },
            { icon: 'shield', title: 'Secure', description: 'Enterprise-grade security' },
            { icon: 'globe', title: 'Global', description: 'Available worldwide' },
          ]
        },
        schema: {
          title: { type: 'string', label: 'Section Title' },
          subtitle: { type: 'string', label: 'Section Subtitle' },
          columns: { type: 'number', label: 'Columns', min: 1, max: 4 },
          features: { type: 'array', label: 'Features', items: { icon: 'string', title: 'string', description: 'string' } }
        }
      },
      {
        name: 'Call to Action', code: 'cta-default', blockType: 'cta', category: 'marketing',
        description: 'A prominent call-to-action section with heading and button',
        isSystem: true, status: 'active',
        defaultProps: {
          headline: 'Ready to get started?',
          subtitle: 'Join thousands of satisfied customers today',
          buttonText: 'Start Free Trial',
          buttonUrl: '/signup',
          style: 'centered'
        },
        schema: {
          headline: { type: 'string', label: 'Headline' },
          subtitle: { type: 'string', label: 'Subtitle' },
          buttonText: { type: 'string', label: 'Button Text' },
          buttonUrl: { type: 'string', label: 'Button URL' },
          style: { type: 'select', label: 'Style', options: ['centered', 'left', 'split'] }
        }
      },
      {
        name: 'Contact Section', code: 'contact-default', blockType: 'contact', category: 'content',
        description: 'Contact information with optional embedded form',
        isSystem: true, status: 'active',
        defaultProps: {
          title: 'Contact Us',
          subtitle: 'Get in touch with our team',
          email: 'info@company.com',
          phone: '+1 (555) 000-0000',
          address: '123 Business St, City, Country',
          showForm: true
        },
        schema: {
          title: { type: 'string', label: 'Title' },
          subtitle: { type: 'string', label: 'Subtitle' },
          email: { type: 'string', label: 'Email' },
          phone: { type: 'string', label: 'Phone' },
          address: { type: 'string', label: 'Address' },
          showForm: { type: 'boolean', label: 'Show Contact Form' }
        }
      },
      {
        name: 'Text Content', code: 'text-default', blockType: 'text', category: 'content',
        description: 'Rich text content block',
        isSystem: true, status: 'active',
        defaultProps: {
          content: '<p>Enter your content here...</p>',
          maxWidth: '800px'
        },
        schema: {
          content: { type: 'richtext', label: 'Content' },
          maxWidth: { type: 'string', label: 'Max Width' }
        }
      },
      {
        name: 'FAQ Section', code: 'faq-default', blockType: 'faq', category: 'content',
        description: 'Frequently asked questions with expandable answers',
        isSystem: true, status: 'active',
        defaultProps: {
          title: 'Frequently Asked Questions',
          items: [
            { question: 'What is your product?', answer: 'Our product helps businesses manage their operations efficiently.' },
            { question: 'How much does it cost?', answer: 'We offer flexible pricing plans starting from $29/month.' },
            { question: 'Do you offer support?', answer: 'Yes, we offer 24/7 support for all our customers.' },
          ]
        },
        schema: {
          title: { type: 'string', label: 'Section Title' },
          items: { type: 'array', label: 'FAQ Items', items: { question: 'string', answer: 'string' } }
        }
      },
    ]

    for (const block of defaultBlocks) {
      try {
        const existing = await BlockModel.findAll({ where: { code: block.code }, limit: 1 })
        if (existing.length === 0) {
          await BlockModel.create(block)
        }
      } catch (e) {
        // Skip if already exists
      }
    }

    logger.info(`Seeded ${defaultBlocks.length} default website blocks`)
  }

  private static async seedDefaultTheme(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ThemeModel = ModelRegistry.getAllModels().get('web_themes')
    if (!ThemeModel) {
      logger.warn('WebTheme model not found in registry, skipping default theme seed')
      return
    }

    const defaultTheme = {
      name: 'Default Theme',
      code: 'default',
      description: 'A clean, modern default theme',
      isDefault: true,
      status: 'active',
      headerLayout: 'left',
      footerLayout: 'simple',
      colors: {
        primary: '#3b82f6',
        secondary: '#64748b',
        accent: '#10b981',
        background: '#ffffff',
        surface: '#f8fafc',
        text: '#1e293b',
        textMuted: '#64748b',
        border: '#e2e8f0',
        error: '#ef4444',
        success: '#22c55e',
        warning: '#f59e0b'
      },
      fonts: {
        heading: 'Inter',
        body: 'Inter',
        mono: 'JetBrains Mono',
        headingWeight: '700',
        bodyWeight: '400'
      }
    }

    try {
      const existing = await ThemeModel.findAll({ where: { code: defaultTheme.code }, limit: 1 })
      if (existing.length === 0) {
        await ThemeModel.create(defaultTheme)
        logger.info('Seeded default website theme')
      }
    } catch (e) {
      // Skip if already exists
    }
  }
}
