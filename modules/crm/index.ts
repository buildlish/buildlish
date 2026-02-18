import { logger } from '@tedred/core'
import { Express } from 'express'

// Export all models
export * from './models'

// Module initialization
export class CrmModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🤝 Initializing CRM module...')

      // Register all models first
      const { registerCrmModels } = await import('./models/index.js')
      await registerCrmModels()

      // Use the automatic table creation system from BaseModel
      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ CRM module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize CRM module', error)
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
      logger.info('🤝 Generating CRM module APIs...')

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

      this.apisGenerated = true
      logger.info('✅ CRM module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate CRM module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('🤝 Seeding CRM module data...')

    await this.seedApps()
    await this.seedStages()
    await this.seedMenus()
    await this.seedViews()

    logger.info('✅ CRM module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found in registry, skipping CRM app seed')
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
      name: 'CRM', code: 'crm', icon: 'handshake', color: '#f59e0b',
      module: 'crm', sequence: 10, status: 'active', category: 'Sales',
      description: 'Manage leads, opportunities, and sales pipeline'
    })
  }

  private static async seedStages(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const StageModel = ModelRegistry.getAllModels().get('crm_stages')
    if (!StageModel) {
      logger.warn('CrmStage model not found in registry, skipping stage seed')
      return
    }

    const defaultStages = [
      { name: 'New', code: 'new', sequence: 1, probability: 10, isWon: false, isFolded: false, is_active: true, color: '#6366f1' },
      { name: 'Qualified', code: 'qualified', sequence: 2, probability: 25, isWon: false, isFolded: false, is_active: true, color: '#3b82f6' },
      { name: 'Proposition', code: 'proposition', sequence: 3, probability: 50, isWon: false, isFolded: false, is_active: true, color: '#f59e0b' },
      { name: 'Negotiation', code: 'negotiation', sequence: 4, probability: 75, isWon: false, isFolded: false, is_active: true, color: '#f97316' },
      { name: 'Won', code: 'won', sequence: 5, probability: 100, isWon: true, isFolded: false, is_active: true, color: '#22c55e' },
      { name: 'Lost', code: 'lost', sequence: 6, probability: 0, isWon: false, isFolded: true, is_active: true, color: '#ef4444' },
    ]

    for (const stage of defaultStages) {
      try {
        const existing = await StageModel.findAll({ where: { code: stage.code }, limit: 1 })
        if (existing.length === 0) {
          await StageModel.create(stage)
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${defaultStages.length} CRM stages`)
  }

  private static async seedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!MenuModel) {
      logger.warn('Menu model not found in registry, skipping CRM menu seed')
      return
    }

    // Find the CRM app
    let crmApp: any = null
    if (AppModel) {
      try {
        const apps = await AppModel.findAll({ where: { code: 'crm' }, limit: 1 })
        crmApp = apps[0] || null
      } catch (e) {}
    }
    const appId = crmApp?.id || null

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

    // ── Category: Sales ──
    const salesGroup = await upsertMenu({
      name: 'Sales', code: 'crm_sales', sequence: 10, level: 0,
      type: 'group', icon: 'trending-up', is_active: true, app_id: appId,
      metadata: { defaultOpen: true }
    })

    const salesChildren = [
      { name: 'Pipeline', code: 'crm_pipeline', model: 'CrmLead', view_id: 'crmlead.kanban', view_type: 'kanban', icon: 'kanban', sequence: 1 },
      { name: 'Leads', code: 'crm_leads', model: 'CrmLead', view_id: 'crmlead.list', view_type: 'list', icon: 'user-plus', sequence: 2 },
      { name: 'Activities', code: 'crm_activities', model: 'CrmActivity', view_id: 'crmactivity.list', view_type: 'list', icon: 'calendar-check', sequence: 3 },
    ]

    for (const child of salesChildren) {
      await upsertMenu({
        ...child,
        parent_id: (salesGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Configuration ──
    const configGroup = await upsertMenu({
      name: 'Configuration', code: 'crm_config', sequence: 20, level: 0,
      type: 'group', icon: 'settings', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const configChildren = [
      { name: 'Stages', code: 'crm_stages', model: 'CrmStage', view_id: 'crmstage.list', view_type: 'list', icon: 'layers', sequence: 1 },
      { name: 'Tags', code: 'crm_tags', model: 'CrmTag', view_id: 'crmtag.list', view_type: 'list', icon: 'tag', sequence: 2 },
    ]

    for (const child of configChildren) {
      await upsertMenu({
        ...child,
        parent_id: (configGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }
  }

  private static async seedViews(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ViewModel = ModelRegistry.getAllModels().get('views')
    if (!ViewModel) {
      logger.warn('View model not found in registry, skipping CRM view seed')
      return
    }

    const { allCrmViews } = await import('./views/index.js')

    let seeded = 0
    for (const viewData of allCrmViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
        seeded++
      } catch (e: any) {
        logger.error(`Failed to seed CRM view "${viewData.id}": ${e.message || e}`)
      }
    }
    logger.info(`Seeded ${seeded}/${allCrmViews.length} CRM views`)
  }
}

// Auto-initialize on import
CrmModule.initialize().catch(console.error)
