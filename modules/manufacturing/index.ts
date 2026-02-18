import { logger } from '@tedred/core'
import { Express } from 'express'

export class ManufacturingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('🏭 Initializing Manufacturing module...')
      this.initialized = true
      logger.info('✅ Manufacturing module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Manufacturing module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('🏭 Seeding Manufacturing module data...')
    await this.seedApps()
    logger.info('✅ Manufacturing module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found, skipping Manufacturing app seed')
      return
    }

    const upsertApp = async (data: any) => {
      try {
        const existing = await AppModel.findAll({ where: { code: data.code }, limit: 1 })
        if (existing.length === 0) return await AppModel.create(data)
        const record = existing[0] as any
        await AppModel.update(record.id, data)
        return { ...record, ...data, id: record.id }
      } catch (e) { return null }
    }

    await upsertApp({
      name: 'Manufacturing', code: 'manufacturing', icon: 'factory', color: '#f97316',
      module: 'manufacturing', sequence: 26, status: 'active', category: 'Supply Chain',
      description: 'Manage production orders, bills of materials, and work centers'
    })
  }
}

ManufacturingModule.initialize().catch(console.error)
