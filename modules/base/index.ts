import { logger } from '@tedred/core'
import { Express } from 'express'

// Export all models
export * from './models'

// Export services
export * from './src/services'
export * from './src/routes'
export * from './src/middleware'

// Module initialization
export class BaseModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('🚀 Initializing Base module...')

      // Register all models first
      const { registerBaseModels } = await import('./models/index.js')
      await registerBaseModels()

      // Use the new automatic table creation system from BaseModel
      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Base module initialized successfully with automatic table creation')
    } catch (error) {
      logger.error('❌ Failed to initialize Base module', error)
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
      logger.info('🚀 Generating automatic APIs for all models...')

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
      logger.info('✅ Automatic APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding base module data...')

    // Seed languages from data file
    await this.seedLanguages()

    // Seed countries from data file
    await this.seedCountries()

    // Seed apps
    await this.seedApps()

    // Seed default menus
    await this.seedMenus()

    // Seed default views
    await this.seedViews()

    // Seed actions
    await this.seedActions()

    logger.info('Base module data seeded successfully')
  }

  private static async seedLanguages(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const LanguageModel = ModelRegistry.getAllModels().get('languages')
    if (!LanguageModel) {
      logger.warn('Language model not found in registry, skipping language seed')
      return
    }

    const { languages } = await import('./data/languages.js')

    for (const lang of languages) {
      try {
        const existing = await LanguageModel.findAll({ where: { code: lang.code }, limit: 1 })
        if (existing.length === 0) {
          await LanguageModel.create({
            ...lang,
            status: 'active',
            isDefault: lang.isDefault || false,
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${languages.length} languages`)
  }

  private static async seedCountries(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const CountryModel = ModelRegistry.getAllModels().get('countries')
    if (!CountryModel) {
      logger.warn('Country model not found in registry, skipping country seed')
      return
    }

    const { countries } = await import('./data/countries.js')

    for (const country of countries) {
      try {
        const existing = await CountryModel.findAll({ where: { code: country.code }, limit: 1 })
        if (existing.length === 0) {
          await CountryModel.create({
            ...country,
            status: 'active',
          })
        }
      } catch (e) {
        // Skip duplicates silently
      }
    }

    logger.info(`Seeded ${countries.length} countries`)
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found in registry, skipping app seed')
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
      name: 'Settings', code: 'settings', icon: 'settings', color: '#6366f1',
      module: 'base', sequence: 100, status: 'active', category: 'Administration',
      description: 'System configuration, master data, and administration'
    })
  }

  private static async seedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!MenuModel) {
      logger.warn('Menu model not found in registry, skipping menu seed')
      return
    }

    // Find the Settings app
    let settingsApp: any = null
    if (AppModel) {
      try {
        const apps = await AppModel.findAll({ where: { code: 'settings' }, limit: 1 })
        settingsApp = apps[0] || null
      } catch (e) {}
    }
    const appId = settingsApp?.id || null

    // Remove deprecated menus
    try {
      const deprecated = ['dashboard', 'settings']
      for (const code of deprecated) {
        const old = await MenuModel.findAll({ where: { code }, limit: 1 })
        if (old.length > 0) await MenuModel.delete((old[0] as any).id)
      }
    } catch (e) {}

    // Helper: create or update menu by code
    const upsertMenu = async (data: any) => {
      try {
        const existing = await MenuModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) {
          return await MenuModel.create(data)
        }
        // Update existing menu with new data (e.g. app_id, parent_id)
        const record = existing[0] as any
        await MenuModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch (e) {
        return null
      }
    }

    // ── Category: Master Data ──
    const masterData = await upsertMenu({
      name: 'Master Data', code: 'master', sequence: 10, level: 0,
      type: 'group', icon: 'database', is_active: true, app_id: appId,
      metadata: { defaultOpen: true }
    })

    const masterChildren = [
      { name: 'Companies', code: 'companies', model: 'Company', view_id: 'company.list', view_type: 'list', icon: 'building', sequence: 1 },
      { name: 'Users', code: 'users', model: 'User', view_id: 'user.list', view_type: 'list', icon: 'users', sequence: 2 },
      { name: 'Departments', code: 'departments', model: 'Department', view_id: 'department.list', view_type: 'list', icon: 'git-branch', sequence: 3 },
      { name: 'Branches', code: 'branches', model: 'Branch', view_id: 'branch.list', view_type: 'list', icon: 'map-pin', sequence: 4 },
      { name: 'Currencies', code: 'currencies', model: 'Currency', view_id: 'currency.list', view_type: 'list', icon: 'circle-dollar-sign', sequence: 5 },
      { name: 'Languages', code: 'languages', model: 'Language', view_id: 'language.list', view_type: 'list', icon: 'globe', sequence: 6 },
      { name: 'Countries', code: 'countries', model: 'Country', view_id: 'country.list', view_type: 'list', icon: 'flag', sequence: 7 },
      { name: 'States', code: 'states', model: 'State', view_id: 'state.list', view_type: 'list', icon: 'map', sequence: 8 },
      { name: 'Cities', code: 'cities', model: 'City', view_id: 'city.list', view_type: 'list', icon: 'landmark', sequence: 9 },
    ]

    for (const child of masterChildren) {
      await upsertMenu({
        ...child,
        parent_id: (masterData as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }

    // ── Category: Configuration ──
    const configGroup = await upsertMenu({
      name: 'Configuration', code: 'config_group', sequence: 20, level: 0,
      type: 'group', icon: 'wrench', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const configChildren = [
      { name: 'Configuration', code: 'config', model: 'Config', view_id: 'config.list', view_type: 'list', icon: 'wrench', sequence: 1 },
      { name: 'Sequences', code: 'sequences', model: 'Sequence', view_id: 'sequence.list', view_type: 'list', icon: 'hash', sequence: 2 },
      { name: 'Actions', code: 'actions', model: 'Action', view_id: 'action.list', view_type: 'list', icon: 'zap', sequence: 3 },
      { name: 'Apps', code: 'apps', model: 'App', view_id: 'app.list', view_type: 'list', icon: 'layout-grid', sequence: 4 },
      { name: 'Menus', code: 'menus', model: 'Menu', view_id: 'menu.list', view_type: 'list', icon: 'menu', sequence: 5 },
      { name: 'Modules', code: 'modules', model: 'Module', view_id: 'module.list', view_type: 'list', icon: 'puzzle', sequence: 6 },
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

    // ── Category: Monitoring ──
    const monitorGroup = await upsertMenu({
      name: 'Monitoring', code: 'monitor_group', sequence: 30, level: 0,
      type: 'group', icon: 'activity', is_active: true, app_id: appId,
      metadata: { defaultOpen: false }
    })

    const monitorChildren = [
      { name: 'Activities', code: 'activities', model: 'Activity', view_id: 'activity.list', view_type: 'list', icon: 'activity', sequence: 1 },
      { name: 'Sessions', code: 'sessions', model: 'Session', view_id: 'session.list', view_type: 'list', icon: 'monitor', sequence: 2 },
    ]

    for (const child of monitorChildren) {
      await upsertMenu({
        ...child,
        parent_id: (monitorGroup as any)?.id,
        app_id: appId,
        level: 1,
        type: 'menu',
        action_type: 'view',
        is_active: true,
      })
    }
  }

  private static async seedActions(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ActionModel = ModelRegistry.getAllModels().get('actions')
    if (!ActionModel) {
      logger.warn('Action model not found in registry, skipping action seed')
      return
    }

    const upsertAction = async (data: any) => {
      try {
        const existing = await ActionModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) {
          return await ActionModel.create(data)
        }
        const record = existing[0] as any
        await ActionModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch (e) {
        return null
      }
    }

    // ── Module actions ──
    const moduleActions = [
      {
        name: 'Install', code: 'module.install', type: 'server',
        model: 'Module', url: '/api/modules/{code}/install', method: 'POST',
        binding: 'action', bindingModel: 'Module',
        bindingViewTypes: ['list', 'kanban', 'form'],
        domain: [['status', '=', 'available']],
        options: { variant: 'default' },
        icon: 'download', sequence: 1, isActive: true,
      },
      {
        name: 'Upgrade', code: 'module.upgrade', type: 'server',
        model: 'Module', url: '/api/modules/{code}/upgrade', method: 'POST',
        binding: 'action', bindingModel: 'Module',
        bindingViewTypes: ['list', 'kanban', 'form'],
        domain: [['status', 'in', ['installed', 'disabled']]],
        options: { variant: 'outline' },
        icon: 'arrow-up-circle', sequence: 2, isActive: true,
      },
      {
        name: 'Deactivate', code: 'module.deactivate', type: 'server',
        model: 'Module', url: '/api/modules/{code}/toggle', method: 'PATCH',
        binding: 'action', bindingModel: 'Module',
        bindingViewTypes: ['list', 'kanban', 'form'],
        domain: [['isActive', '=', true], ['isSystem', '=', false]],
        options: { variant: 'outline' },
        icon: 'pause-circle', sequence: 3, isActive: true,
      },
      {
        name: 'Activate', code: 'module.activate', type: 'server',
        model: 'Module', url: '/api/modules/{code}/toggle', method: 'PATCH',
        binding: 'action', bindingModel: 'Module',
        bindingViewTypes: ['list', 'kanban', 'form'],
        domain: [['isActive', '=', false], ['isSystem', '=', false]],
        options: { variant: 'default' },
        icon: 'play-circle', sequence: 4, isActive: true,
      },
      {
        name: 'Uninstall', code: 'module.uninstall', type: 'server',
        model: 'Module', url: '/api/modules/{code}/uninstall', method: 'POST',
        binding: 'action', bindingModel: 'Module',
        bindingViewTypes: ['list', 'kanban', 'form'],
        domain: [['status', 'in', ['installed', 'disabled']], ['isSystem', '=', false]],
        options: { variant: 'destructive' },
        icon: 'trash-2', sequence: 5, isActive: true,
      },
    ]

    for (const action of moduleActions) {
      await upsertAction(action)
    }

    // ── App actions ──
    const appActions = [
      {
        name: 'Activate', code: 'app.activate', type: 'server',
        model: 'App', url: '/api/apps/{code}/toggle', method: 'PATCH',
        binding: 'action', bindingModel: 'App',
        bindingViewTypes: ['list', 'form'],
        domain: [['status', '=', 'inactive']],
        options: { variant: 'default' },
        icon: 'play-circle', sequence: 1, isActive: true,
      },
      {
        name: 'Deactivate', code: 'app.deactivate', type: 'server',
        model: 'App', url: '/api/apps/{code}/toggle', method: 'PATCH',
        binding: 'action', bindingModel: 'App',
        bindingViewTypes: ['list', 'form'],
        domain: [['status', '=', 'active']],
        options: { variant: 'destructive' },
        icon: 'pause-circle', sequence: 2, isActive: true,
      },
    ]

    for (const action of appActions) {
      await upsertAction(action)
    }

    logger.info(`Seeded ${moduleActions.length + appActions.length} actions`)
  }

  private static async seedViews(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ViewModel = ModelRegistry.getAllModels().get('views')
    if (!ViewModel) {
      logger.warn('View model not found in registry, skipping view seed')
      return
    }

    const { allViews } = await import('./views/index.js')

    for (const viewData of allViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
      } catch (e) {
        // Silently skip if seed fails for a view
      }
    }
  }
}

// Auto-initialize on import
BaseModule.initialize().catch(console.error)