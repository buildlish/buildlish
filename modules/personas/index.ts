import { logger, Express } from '@buildlish/core'

export * from './models'
export { PersonaResolver, filterMenusByPersona } from './src/PersonaResolver'
export type { ResolvedPersona, UserLike } from './src/PersonaResolver'

export class PersonasModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Personas module...')

      const { registerPersonasModels } = await import('./models/index.js')
      await registerPersonasModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Personas module initialized')
    } catch (error) {
      logger.error('Failed to initialize Personas module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Personas module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      this.apisGenerated = true
      logger.info('Personas module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Personas module APIs', error)
      throw error
    }
  }

  /**
   * Seed runs ONCE on a fresh install — only when the personas table is
   * empty. Inserts a single "Owner" persona that matches the bootstrap
   * admin user and points at the shell the web module has (presumably)
   * registered under code "admin". Operators can rename, disable, or
   * delete it freely — nothing in core depends on its existence.
   *
   * Hardcoded behavior is intentionally minimal:
   *   - Only fires when count = 0 (idempotent on every subsequent boot)
   *   - Uses 'admin' as a shellCode by convention because that is the
   *     code the web module registers under. If web is uninstalled,
   *     the resolved user falls through to the diagnostic shell.
   */
  static async seed(): Promise<void> {
    logger.info('Seeding Personas module...')

    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
      if (!PersonaModel) {
        logger.warn('Personas: model not registered yet; skipping seed')
        return
      }

      const existing = await PersonaModel.count().catch(() => 0)
      if (existing > 0) {
        logger.info(`Personas: ${existing} persona(s) already exist; bootstrap skipped`)
        return
      }

      // No personas yet — drop in a single starter that admins can
      // immediately rename. Match rule fires for type=admin only, so
      // non-admin first-logins fall through to the diagnostic shell
      // (which guides the operator to assign a persona).
      const { config: appConfig } = await import('@buildlish/core')
      const tenantId =
        appConfig.get('DEFAULT_TENANT_ID') ||
        (await this.peekFirstTenant())

      if (!tenantId) {
        logger.warn(
          'Personas: no DEFAULT_TENANT_ID and no existing tenant rows; ' +
          'skipping bootstrap persona. Complete admin setup first.',
        )
        return
      }

      await PersonaModel.create({
        tenant_id: tenantId,
        code: 'owner',
        name: 'Owner',
        description:
          'Auto-created on first install. Rename, edit match rules, or replace freely — nothing in core depends on this row.',
        matchRules: [['user.type', '=', 'admin']],
        shellCode: 'admin',
        defaultRoute: '/',
        priority: 100,
        isActive: true,
        metadata: { autoCreated: true, autoCreatedReason: 'first-install bootstrap (zero personas existed)' },
      }).catch((err: any) => {
        logger.warn(`Personas: bootstrap persona insert failed (continuing): ${err.message}`)
      })

      logger.info('Personas: bootstrap "Owner" persona created')
    } catch (err: any) {
      logger.warn(`Personas: seed step failed (non-fatal): ${err.message}`)
    }
  }

  /**
   * Best-effort lookup for an existing tenant when DEFAULT_TENANT_ID
   * isn't set in env. We do this rather than picking a synthetic UUID
   * so the bootstrap persona is always anchored to a real tenant.
   */
  private static async peekFirstTenant(): Promise<string | undefined> {
    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const ModuleModel = ModelRegistry.getAllModels().get('modules') as any
      if (!ModuleModel) return undefined
      const rows = await ModuleModel.findAll({ limit: 1 }).catch(() => [])
      const first = rows[0]
      return first?.tenantId || first?.tenant_id
    } catch {
      return undefined
    }
  }
}
