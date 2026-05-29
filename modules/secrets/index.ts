import { logger, Express } from '@buildlish/core'

// Public API — other modules `import { SecretsService } from '@buildlish/module-secrets'`
export * from './models'
export { SecretsService } from './services/SecretsService'
export { EncryptionService } from './services/EncryptionService'
export { AccessControl } from './services/AccessControl'
export type { GetOptions, SetOptions, ListFilter } from './services/SecretsService'
export type { SecretActorContext } from './services/AccessControl'

export class SecretsModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('🔐 Initializing Secrets module...')

      const { registerSecretsModels } = await import('./models/index.js')
      await registerSecretsModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // Bootstrap the default master key row (idempotent)
      const { EncryptionService } = await import('./services/EncryptionService.js')
      await EncryptionService.bootstrap()

      this.initialized = true
      logger.info('✅ Secrets module initialized successfully')
    } catch (error) {
      logger.error('❌ Failed to initialize Secrets module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('🔐 Generating Secrets module APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      this.registerSecretsRoutes(app)

      this.apisGenerated = true
      logger.info('✅ Secrets module APIs generated successfully')
    } catch (error) {
      logger.error('❌ Failed to generate Secrets module APIs', error)
      throw error
    }
  }

  /**
   * High-level endpoints that wrap SecretsService and never expose ciphertext
   * directly. Standard model CRUD routes for `secrets`, `secret_vaults`,
   * `secret_shares`, `secret_access_logs`, `encryption_keys` are auto-mounted
   * by ApiRouter above — but those operate on the raw `encryptedValue` column,
   * so writes go through these wrapped endpoints instead.
   */
  private static registerSecretsRoutes(app: Express): void {
    // GET decrypted value (system / module / authorized user only)
    app.post('/api/secrets/resolve', async (req: any, res: any) => {
      try {
        const { SecretsService } = await import('./services/SecretsService.js')
        const ctx = this.contextFromRequest(req)
        const value = await SecretsService.get(req.body?.code, {
          ...ctx,
          environment: req.body?.environment,
          fallbackEnv: req.body?.fallbackEnv,
        })
        res.json({ success: value !== null, data: value !== null ? { value, found: true } : { found: false } })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // SET a secret (create or upsert) — encrypts on the way in
    app.post('/api/secrets', async (req: any, res: any) => {
      try {
        const { SecretsService } = await import('./services/SecretsService.js')
        const ctx = this.contextFromRequest(req)
        const result = await SecretsService.set(req.body?.code, req.body?.value, {
          ...ctx,
          scope: req.body?.scope,
          vaultId: req.body?.vaultId,
          name: req.body?.name,
          description: req.body?.description,
          provider: req.body?.provider,
          secretType: req.body?.secretType,
          environment: req.body?.environment,
          expiresAt: req.body?.expiresAt,
          rotateAfterDays: req.body?.rotateAfterDays,
          tags: req.body?.tags,
          upsert: req.body?.upsert,
        })
        res.status(result.created ? 201 : 200).json({ success: true, data: result })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // ROTATE — replace the value, keep history
    app.post('/api/secrets/:id/rotate', async (req: any, res: any) => {
      try {
        const { SecretsService } = await import('./services/SecretsService.js')
        const ctx = this.contextFromRequest(req)
        await SecretsService.rotate(req.params.id, req.body?.value, ctx)
        res.json({ success: true })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // REVOKE
    app.post('/api/secrets/:id/revoke', async (req: any, res: any) => {
      try {
        const { SecretsService } = await import('./services/SecretsService.js')
        const ctx = this.contextFromRequest(req)
        await SecretsService.revoke(req.params.id, ctx, req.body?.reason)
        res.json({ success: true })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // LIST (sanitized — no ciphertext, no decryption)
    app.get('/api/secrets', async (req: any, res: any) => {
      try {
        const { SecretsService } = await import('./services/SecretsService.js')
        const ctx = this.contextFromRequest(req)
        const items = await SecretsService.list({
          ...ctx,
          provider: req.query?.provider as string | undefined,
          environment: req.query?.environment as string | undefined,
          scope: req.query?.scope as string | undefined,
          vaultId: req.query?.vaultId as string | undefined,
          status: req.query?.status as string | undefined,
          search: req.query?.search as string | undefined,
          limit: req.query?.limit ? Number(req.query.limit) : undefined,
        })
        res.json({ success: true, data: items })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // SHARE — grant access to a user / group / role / module
    app.post('/api/secrets/:id/share', async (req: any, res: any) => {
      try {
        const { SecretShare } = await import('./models/SecretShare.model.js')
        const share = await SecretShare.create({
          secretId: req.params.id,
          granteeType: req.body?.granteeType,
          granteeId: req.body?.granteeId,
          permission: req.body?.permission ?? 'use',
          environment: req.body?.environment ?? null,
          expiresAt: req.body?.expiresAt ?? null,
          grantedBy: req.user?.id ?? null,
          grantedAt: new Date().toISOString(),
          status: 'active',
        })
        res.status(201).json({ success: true, data: share })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // REVOKE a share
    app.post('/api/secrets/shares/:id/revoke', async (req: any, res: any) => {
      try {
        const { SecretShare } = await import('./models/SecretShare.model.js')
        await SecretShare.update(req.params.id, {
          status: 'revoked',
          revokedAt: new Date().toISOString(),
          revokedBy: req.user?.id ?? null,
          reason: req.body?.reason ?? null,
        })
        res.json({ success: true })
      } catch (err: any) {
        res.status(400).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    // Re-wrap every secret under the active key (after master rotation)
    app.post('/api/secrets/admin/rewrap-all', async (req: any, res: any) => {
      try {
        if (!req.user?.isAdmin && !req.headers['x-buildlish-system']) {
          return res.status(403).json({ success: false, error: 'admin only' })
        }
        const { SecretsService } = await import('./services/SecretsService.js')
        const result = await SecretsService.rewrapAll({ asSystem: true, batchSize: req.body?.batchSize })
        res.json({ success: true, data: result })
      } catch (err: any) {
        res.status(500).json({ success: false, error: err?.message ?? String(err) })
      }
    })

    logger.info('  Secrets: POST /api/secrets/resolve  ·  POST /api/secrets  ·  POST /:id/rotate  ·  POST /:id/revoke')
    logger.info('  Secrets: POST /api/secrets/:id/share  ·  POST /api/secrets/shares/:id/revoke')
    logger.info('  Secrets: GET  /api/secrets  ·  POST /api/secrets/admin/rewrap-all')
  }

  private static contextFromRequest(req: any): {
    userId?: string
    companyId?: string
    projectId?: string
    moduleCode?: string
    roles?: string[]
    groupIds?: string[]
    isAdmin?: boolean
  } {
    const user = req.user ?? {}
    return {
      userId: user.id,
      companyId: user.companyId ?? req.headers['x-company-id'],
      projectId: req.body?.projectId ?? req.query?.projectId,
      moduleCode: req.headers['x-module-code'] ?? req.body?.moduleCode,
      roles: user.roles,
      groupIds: user.groupIds,
      isAdmin: !!user.isAdmin || req.headers['x-buildlish-system'] === '1',
    }
  }

  static async seed(): Promise<void> {
    logger.info('🔐 Seeding secrets module data...')
    logger.info('✅ Secrets module data seeded successfully')
  }
}
