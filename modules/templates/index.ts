import { logger, Express } from '@buildlish/core'
import { registerTemplateModels, BusinessTemplate } from './models'

export * from './models'
export { TemplateInstaller } from './services/TemplateInstaller'

/**
 * Templates module — vertical recipes for provisioning workspaces.
 *
 * Boot flow:
 *   1. Register models (BusinessTemplate, TemplateInstance, TemplateRun)
 *   2. Seed built-in templates (cars_dealership, cafe) — idempotent
 *   3. Register Yahya skills/tools so the agent can author + install
 *   4. Mount /api/templates routes
 *
 * Idempotent across every step. Hot-reload safe.
 */
export class TemplatesModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    try {
      logger.info('Initializing Templates module...')
      await registerTemplateModels()
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // Seed built-in templates.
      try {
        const { BUILTIN_TEMPLATES } = await import('./data/index.js')
        let inserted = 0
        for (const spec of BUILTIN_TEMPLATES) {
          const existing: any[] = await (BusinessTemplate as any).findAll({
            where: { code: spec.code }, limit: 1,
          } as any).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          await (BusinessTemplate as any).create(spec).catch((err: any) => {
            logger.warn?.(`[templates] failed to seed ${spec.code}: ${err?.message}`)
          })
          inserted++
        }
        if (inserted > 0) {
          logger.info(`   ↳ seeded ${inserted} built-in templates`)
        }
      } catch (e: any) {
        logger.warn('   ↳ template seed skipped: ' + (e?.message || e))
      }

      // Register Yahya tools.
      try {
        const { registerTemplateTools } = await import('./services/TemplateSkills.js')
        registerTemplateTools()
        logger.info('   ↳ template tools registered (list/view/install/author/publish)')
      } catch (e: any) {
        logger.warn('   ↳ template tools unavailable: ' + (e?.message || e))
      }

      this.initialized = true
      logger.info('Templates module initialized')
    } catch (error) {
      logger.error('Failed to initialize Templates module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    try {
      logger.info('Generating Templates module APIs...')
      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })
      const { createTemplatesRouter } = await import('./routes/templates.js')
      app.use('/api/templates', createTemplatesRouter())
      this.apisGenerated = true
      logger.info('Templates module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Templates module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Templates module data...')
    logger.info('Templates module data seeded')
  }
}

export default TemplatesModule
