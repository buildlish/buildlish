import type { Express } from '@buildlish/core'
import { registerBrowserModels } from './models'

/**
 * BrowserModule — LLM-driven browser automation for non-API systems.
 *
 *   initialize(): register the two models (sessions + action logs).
 *
 * Live browser sessions are spun up on demand by BrowserService —
 * not at module init — because Stagehand/Playwright are optional
 * peer deps and we want this module to be safe to install on a
 * server without browser binaries available.
 */
export class BrowserModule {
  async initialize(): Promise<void> {
    await registerBrowserModels()
  }

  async generateApis(_app: Express): Promise<void> {
    // Session create/list endpoints will mount here once the OAuth-
    // style "log in to QuickBooks" flow lands; the model CRUD via
    // auto-API is enough for v0.
  }
}

export * from './models'
export { BrowserService } from './services/BrowserService'

export default BrowserModule
