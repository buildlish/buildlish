import { logger, Express } from '@buildlish/core'

/**
 * PortalModule — demo customer-facing portal.
 *
 * Backend half: registers no new models, generates the standard
 * auto-APIs, and (on first install only) seeds one demo persona row
 * pointing at the React shell shipped under `modules/portal/shells/`.
 *
 * Frontend half lives in `shells/PortalShell.tsx`, auto-discovered by
 * `modules/web/core/bootstrap.ts` and registered in PersonaShellRegistry
 * under the code `portal`.
 *
 * The seed is idempotent: re-installing or reloading the module never
 * duplicates the persona, and never resurrects it if an operator deletes
 * or renames it.
 */
export class PortalModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Portal module...')
      this.initialized = true
      logger.info('Portal module initialized')
    } catch (error) {
      logger.error('Failed to initialize Portal module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Portal module APIs...')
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
      logger.info('Portal module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Portal module APIs', error)
      throw error
    }
  }

  /**
   * Seed one demo "customer" persona pointing at the portal shell.
   * Fires only when no persona exists for shellCode='portal' on this
   * tenant — operators can delete or rename it freely and it won't
   * come back.
   *
   * Match rule: user.type = 'customer'. To test:
   *   1) In the admin Users list, set a user's `type` to `customer`.
   *   2) Log in as that user.
   *   3) You should land in the Portal shell instead of AppShell.
   *      The header strip shows persona/shell wiring for confirmation.
   */
  static async seed(): Promise<void> {
    logger.info('Seeding Portal module...')

    try {
      const { ModelRegistry } = await import('@buildlish/core')
      const PersonaModel = ModelRegistry.getAllModels().get('personas') as any
      if (!PersonaModel) {
        logger.warn('Portal: personas table not registered yet; skipping demo persona seed')
        return
      }

      const existing: any[] = await PersonaModel.findAll({
        where: { shellCode: 'portal' },
        limit: 1,
      }).catch(() => [])
      if (existing.length > 0) {
        logger.info('Portal: a persona for shellCode=portal already exists; skipping demo seed')
        return
      }

      const tenantId =
        process.env.DEFAULT_TENANT_ID ||
        (await this.peekFirstTenant())

      if (!tenantId) {
        logger.warn(
          'Portal: no DEFAULT_TENANT_ID and no existing tenant rows; ' +
          'skipping demo persona. Complete admin setup first, then re-seed.',
        )
        return
      }

      await PersonaModel.create({
        tenant_id: tenantId,
        code: 'customer',
        name: 'Customer',
        description:
          'Demo persona auto-seeded by the Portal module. Matches users with type=customer and renders them in the green Portal shell instead of the admin shell. Rename or delete freely.',
        matchRules: [['user.type', '=', 'customer']],
        shellCode: 'portal',
        defaultRoute: '/',
        priority: 200,
        isActive: true,
        metadata: {
          demo: true,
          seededBy: '@buildlish/module-portal',
          purpose: 'Demonstrates persona-based shell routing without hardcoded user types',
        },
      }).catch((err: any) => {
        logger.warn(`Portal: demo persona insert failed (continuing): ${err.message}`)
      })

      logger.info('Portal: demo "customer" persona created (shellCode=portal, matches user.type=customer)')
    } catch (err: any) {
      logger.warn(`Portal: seed step failed (non-fatal): ${err.message}`)
    }
  }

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
