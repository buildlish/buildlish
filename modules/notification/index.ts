import { logger } from '@tedred/core'
import { Express } from 'express'

export * from './models'
export { NotificationService } from './services/NotificationService'
export type { CreateNotificationPayload } from './services/NotificationService'

export class NotificationModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('🔔 Initializing Notification module...')
      const { registerNotificationModels } = await import('./models/index.js')
      await registerNotificationModels()

      const { BaseModel } = await import('@tedred/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('✅ Notification module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Notification module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('🔔 Generating Notification module APIs...')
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
      logger.info('✅ Notification module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Notification module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('🔔 Seeding Notification module data...')
    await this.seedViews()
    logger.info('✅ Notification module data seeded successfully')
  }

  private static async seedViews(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const ViewModel = ModelRegistry.getAllModels().get('views')
    if (!ViewModel) return

    const { allNotificationViews } = await import('./views/index.js')

    let seeded = 0
    for (const viewData of allNotificationViews as any[]) {
      try {
        const existing = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
        if (existing.length > 0) {
          await ViewModel.update(viewData.id, viewData)
        } else {
          await ViewModel.create(viewData)
        }
        seeded++
      } catch (e: any) {
        logger.error(`Failed to seed notification view "${viewData.id}": ${e.message || e}`)
      }
    }
    logger.info(`Seeded ${seeded}/${allNotificationViews.length} notification views`)
  }
}

NotificationModule.initialize().catch(console.error)
