import { registerRoutes } from './routes'
import type { Express } from '@buildlish/core'

/**
 * Apps module — Odoo-style install/uninstall surface.
 *
 * `AppsModule.initialize()` is intentionally a no-op. Every `modules`
 * row is owned by `ModuleLoader.syncModulesToDatabase` (which reads
 * each discovered manifest and upserts the row), and every status
 * flip is owned by `installModule()` / `uninstallModule()` /
 * `upgradeModule()`. We used to hand-seed base/web/apps rows here
 * and hardcode `status: 'installed'` for them — pure legacy that
 * duplicated the manifest sync and drifted from it. Removed.
 *
 * The apps module's actual job is mounting the install API routes
 * (`registerRoutes(app)` below) and exposing the ModuleManager UI
 * via its `components/pages/apps_browser.tsx` page.
 */
export class AppsModule {
  static async initialize(): Promise<void> {
    // Nothing to seed — the manifest-driven sync owns the modules table.
  }

  static async generateApis(app: Express): Promise<void> {
    registerRoutes(app)
  }
}

export function initializeAppsModule(app: Express): void {
  registerRoutes(app)
}

// Re-export from base so older callers using
// `@buildlish/module-apps` for the ModuleModel keep working.
export { ModuleModel } from '@buildlish/module-base'
