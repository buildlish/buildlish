import { logger, Express } from '@buildlish/core'

/**
 * Federation — admin module wrapping the existing gateway's federation
 * infrastructure (ServiceRegistry, Saga, gatewayProxy). All endpoints
 * already live in the web module — this module ships only the UI:
 *
 *   modules/federation/pages/FederationServices.tsx
 *   modules/federation/pages/FederationSagas.tsx
 *
 * These pages are auto-discovered by modules/web's pageRegistry glob
 * `modules/${'*'}/components/pages/${'*'}.tsx`. We re-export the same
 * components from /pages/ so they appear under both layouts.
 */
export class FederationModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('Federation module initialized (UI-only — endpoints live in gateway)')
    this.initialized = true
  }

  static async generateApis(_app: Express): Promise<void> {
    // Federation read endpoints (/api/v1/services, /api/v1/sagas) are
    // mounted by modules/web/src/index.ts because they depend on the
    // gateway's in-process ServiceRegistry instance.
  }

  static async seed(): Promise<void> {
    // No seed data
  }
}
