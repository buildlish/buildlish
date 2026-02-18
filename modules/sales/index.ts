import { logger } from '@tedred/core'
import { Express } from 'express'

// Export all models
export * from './models'

// Module initialization
export class SalesModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('💰 Initializing Sales module...')

      // Register all models first
      const { registerSalesModels } = await import('./models/index.js')
      await registerSalesModels()

      // Use the automatic table creation system from BaseModel
      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Sales module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Sales module', error)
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
      logger.info('💰 Generating Sales module APIs...')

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
      logger.info('✅ Sales module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Sales module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('💰 Seeding Sales module data...')

    await this.seedApps()
    await this.seedMenus()
    await this.seedViews()

    logger.info('✅ Sales module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found in registry, skipping Sales app seed')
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
      name: 'Sales', code: 'sales', icon: 'shopping-cart', color: '#8b5cf6',
      module: 'sales', sequence: 15, status: 'active', category: 'Sales',
      description: 'Manage quotations, sales orders, and sales teams'
    })
  }

  private static async seedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!MenuModel) {
      logger.warn('Menu model not found in registry, skipping Sales menu seed')
      return
    }

    // Find the Sales app
    let salesApp: any = null
    if (AppModel) {
      try {
        const apps = await AppModel.findAll({ where: { code: 'sales' }, limit: 1 })
        salesApp = apps[0] || null
      } catch (e) {}
    }
    const appId = salesApp?.id || null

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

    // ── Category: Orders ──
    const ordersGroup = await upsertMenu({
      name: 'Orders', code: 'sales_orders_group', sequence: 10, level: 0,
      type: 'group', icon: 'file-text', is_active: true, app_id: appId,
      metadata: { defaultOpen: true }
    })

    const ordersChildren = [
      { name: 'Quotations', code: 'sales_quotations', model: 'SalesQuotation', view_id: 'salesquotation.list', view_type: 'list', icon: 'file-edit', sequence: 1 },
      { name: 'Sales Orders', code: 'sales_orders', model: 'SalesOrder', view_id: 'salesorder.list', view_type: 'list', icon: 'clipboard-list', sequence: 2 },
    ]

    for (const child of ordersChildren) {
      await upsertMenu({
        ...child,
        parent_id: (ordersGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Configuration ──
    const configGroup = await upsertMenu({
      name: 'Configuration', code: 'sales_config', sequence: 20, level: 0,
      type: 'group', icon: 'settings', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const configChildren = [
      { name: 'Sales Teams', code: 'sales_teams_menu', model: 'SalesTeam', view_id: 'salesteam.list', view_type: 'list', icon: 'users', sequence: 1 },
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
      logger.warn('View model not found in registry, skipping Sales view seed')
      return
    }

    const { allSalesViews } = await import('./views/index.js')

    let seeded = 0
    for (const viewData of allSalesViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
        seeded++
      } catch (e: any) {
        logger.error(`Failed to seed Sales view "${viewData.id}": ${e.message || e}`)
      }
    }
    logger.info(`Seeded ${seeded}/${allSalesViews.length} Sales views`)
  }
}

// Auto-initialize on import
SalesModule.initialize().catch(console.error)
