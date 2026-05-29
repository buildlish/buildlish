/**
 * Operations — umbrella module.
 *
 * This module has no models or APIs of its own. It exists purely as an
 * organisational parent for the sub-modules under `./modules/`:
 *
 *   operations.products    — Product templates, variants, attributes
 *   operations.inventory   — Warehouses, locations, lots, serials, costing
 *   operations.sales       — Quotations, sales orders, UTM tracking
 *   operations.purchase    — RFQs, purchase orders, vendor bills
 *   operations.shipping    — Carriers, delivery methods, shipments
 *
 * Each sub-module is registered as a first-class module by the
 * ModuleLoader (which recurses into `./modules/` when the parent's
 * manifest declares `submodules: true`), so they have their own
 * lifecycle, models, views, menus, and i18n.
 *
 * See ARCHITECTURE.md for the design rationale.
 */
import { logger } from '@buildlish/core'

export class OperationsModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[Operations] Umbrella module ready — sub-modules load independently')
    this.initialized = true
  }

  static async generateApis(): Promise<void> {
    // No APIs — sub-modules mount their own
  }

  static async seed(): Promise<void> {
    // No data — sub-modules seed their own
  }
}
