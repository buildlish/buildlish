import { logger } from '@tedred/core'
import { Express } from 'express'

export * from './models'
export { MailService } from './services/MailService'

export class MailModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('✉️ Initializing Mail module...')
      const { registerMailModels } = await import('./models/index.js')
      await registerMailModels()

      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Mail module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Mail module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('✉️ Generating Mail module APIs...')
      const { AutoApiGenerator } = await import('@tedred/core')
      await AutoApiGenerator.generateAllApis(app, {
        prefix: '/api',
        enableCors: true,
        enableValidation: true,
        enableAuth: false,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      this.apisGenerated = true
      logger.info('✅ Mail module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Mail module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('✉️ Seeding Mail module data...')
    await this.seedApps()
    await this.seedMenus()
    await this.seedViews()
    await this.seedDefaultChannel()
    logger.info('✅ Mail module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) return

    const upsertApp = async (data: any) => {
      try {
        const existing = await AppModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) return await AppModel.create(data)
        const record = existing[0] as any
        await AppModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch { return null }
    }

    await upsertApp({
      name: 'Discuss', code: 'discuss', icon: 'message-circle', color: '#8b5cf6',
      module: 'mail', sequence: 5, status: 'active', category: 'Communication',
      description: 'Internal messaging and communication channels',
    })
  }

  private static async seedMenus(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const MenuModel = ModelRegistry.getAllModels().get('menus')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!MenuModel) return

    let settingsApp: any = null
    if (AppModel) {
      try {
        const apps = await AppModel.findAll({ where: { code: 'settings' }, limit: 1 })
        settingsApp = apps[0] || null
      } catch {}
    }
    const appId = settingsApp?.id || null

    const upsertMenu = async (data: any) => {
      try {
        const existing = await MenuModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) return await MenuModel.create(data)
        const record = existing[0] as any
        await MenuModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch { return null }
    }

    const msgGroup = await upsertMenu({
      name: 'Messaging', code: 'mail_messaging', sequence: 35, level: 0,
      type: 'group', icon: 'message-circle', is_active: true, app_id: appId,
      metadata: { defaultOpen: false },
    })

    const msgChildren = [
      { name: 'Channels', code: 'mail_channels', model: 'MailChannel', view_id: 'mailchannel.list', view_type: 'list', icon: 'hash', sequence: 1 },
      { name: 'Messages', code: 'mail_messages', model: 'MailMessage', view_id: 'mailmessage.list', view_type: 'list', icon: 'mail', sequence: 2 },
    ]

    for (const child of msgChildren) {
      await upsertMenu({
        ...child,
        parent_id: (msgGroup as any)?.id,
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
    if (!ViewModel) return

    const { allMailViews } = await import('./views/index.js')
    let seeded = 0
    for (const viewData of allMailViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
        seeded++
      } catch (e: any) {
        logger.error(`Failed to seed mail view "${viewData.id}": ${e.message || e}`)
      }
    }
    logger.info(`Seeded ${seeded}/${allMailViews.length} mail views`)
  }

  private static async seedDefaultChannel(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ChannelModel = ModelRegistry.getAllModels().get('mail_channels')
    if (!ChannelModel) return

    try {
      const existing = await ChannelModel.findAll({ where: { name: 'General' }, limit: 1 })
      if ((existing as any[]).length === 0) {
        await ChannelModel.create({
          name: 'General',
          description: 'General discussion channel',
          type: 'channel',
          is_active: true,
        })
        logger.info('Created default "General" channel')
      }
    } catch {}
  }
}

MailModule.initialize().catch(console.error)
