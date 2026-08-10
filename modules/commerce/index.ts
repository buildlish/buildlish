import { logger, Express } from '@buildlish/core'

/**
 * Commerce umbrella module — the Shopify-replacement front door.
 *
 * Doesn't ship its own models or routes — every concrete capability
 * lives in a submodule (region / sales_channels / cart / promotions
 * / storefront). This umbrella exists so:
 *   1. A single `commerce` app tile shows in the launcher
 *   2. The commerce menu hangs off a single root
 *   3. We can seed cross-submodule data (Yahya commerce skills)
 *      in one place, idempotently
 */
export class CommerceModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Initializing Commerce umbrella...')

    // Seed commerce Yahya skills. Idempotent on code.
    try {
      const { COMMERCE_SKILLS } = await import('./skills/index.js')
      // @ts-ignore — optional module dep
      const ai = await import('@buildlish/module-ai').catch(() => null)
      if (ai) {
        const { AiSkill, SkillIndexer } = ai as any
        let inserted = 0
        for (const spec of COMMERCE_SKILLS) {
          const existing: any[] = await (AiSkill as any).findAll({
            where: { code: spec.code }, limit: 1,
          } as any).catch(() => [])
          if (Array.isArray(existing) && existing.length > 0) continue
          const created = await (AiSkill as any).create(spec).catch(() => null)
          if (created) {
            inserted++
            if (SkillIndexer) await SkillIndexer.syncSkill(created.id).catch(() => null)
          }
        }
        if (inserted > 0) logger.info(`   ↳ seeded ${inserted} commerce skills`)
      }
    } catch (e: any) {
      logger.warn('   ↳ commerce skills seed skipped: ' + (e?.message || e))
    }

    this.initialized = true
    logger.info('Commerce umbrella initialized')
  }

  static async generateApis(_app: Express): Promise<void> {
    if (!this.initialized) await this.initialize()
  }

  static async seed(): Promise<void> { /* noop */ }
}

export default CommerceModule
