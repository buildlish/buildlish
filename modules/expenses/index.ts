import { logger } from '@tedred/core'
import { Express } from 'express'

export class ExpensesModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('💳 Initializing Expenses module...')
      this.initialized = true
      logger.info('✅ Expenses module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Expenses module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('💳 Seeding Expenses module data...')
    await this.seedApps()
    logger.info('✅ Expenses module data seeded successfully')
  }

  private static async seedApps(): Promise<void> {
    const { ModelRegistry } = await import('@tedred/core')
    const AppModel = ModelRegistry.getAllModels().get('apps')
    if (!AppModel) {
      logger.warn('App model not found, skipping Expenses app seed')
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
      name: 'Expenses', code: 'expenses', icon: 'receipt', color: '#ef4444',
      module: 'expenses', sequence: 21, status: 'active', category: 'Finance',
      description: 'Manage expense reports, approvals, and reimbursements'
    })
  }
}

ExpensesModule.initialize().catch(console.error)
