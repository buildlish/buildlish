import { logger } from '@tedred/core'
import { Express } from 'express'

// Module initialization
export class InventoryModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) {
      return
    }

    try {
      logger.info('📦 Initializing Inventory module...')
      this.initialized = true
      logger.info('✅ Inventory module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Inventory module', error)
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

    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('📦 Seeding Inventory module data...')
    await this.seedApps()
    logger.info('✅ Inventory module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found in registry, skipping Inventory app seed')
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
      name: 'Inventory', code: 'inventory', icon: 'warehouse', color: '#f59e0b',
      module: 'inventory', sequence: 25, status: 'active', category: 'Supply Chain',
      description: 'Manage warehouses, stock moves, and inventory operations'
    })
  }
}

// Auto-initialize on import
InventoryModule.initialize().catch(console.error)
