import { logger, Express } from '@buildlish/core'

export * from './models/index.js'
export { FieldEncryption } from './src/service.js'
export {
  PostQuantumCrypto,
  PQC_ALGORITHMS,
  type SealKeypair,
  type SignKeypair,
  type SignPublicKey,
} from './src/pqc.js'

export class EncryptionModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[encryption] initializing...')
    const { registerEncryptionModels } = await import('./models/index.js')
    await registerEncryptionModels()
    const { BaseModel } = await import('@buildlish/core/model')
    await BaseModel.createAllTables()
    this.initialized = true
    logger.info('[encryption] initialized')
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true, enableValidation: true,
      enablePagination: true, enableSorting: true, enableFiltering: true,
    })
    const { createEncryptionRouter } = await import('./routes/admin.js')
    app.use('/api/encryption', createEncryptionRouter())
    this.apisGenerated = true
    logger.info('[encryption] APIs generated (admin at /api/encryption)')
  }

  static async seed(): Promise<void> { /* tenant DEKs are lazy-created on first encrypt */ }
}
