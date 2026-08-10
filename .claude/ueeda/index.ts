/**
 * Ueeda — umbrella module.
 *
 * Owns no models or APIs itself. Sub-modules under `./modules/` are
 * registered as first-class modules by the ModuleLoader (manifest declares
 * `submodules: true`) and carry their own lifecycle. Sub-modules are
 * grouped by domain prefix:
 *
 *   ueeda.fleet_*    — vehicles, catalog, parts, service, IoT
 *   ueeda.rental_*   — B2C / B2B rental, booking, allocation, pricing
 *   ueeda.sales_*    — showroom, dealer, commission, trade-in, etc.
 *   ueeda.saudi_*    — ZATCA, Wathq, Yakeen, Elm, Tameeni, Najm, Tajeer
 *   ueeda.pay_*      — Tabby, Tamara, Ottu
 */
import { logger } from '@buildlish/core'

export class UeedaModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[ueeda] umbrella ready — sub-modules load independently')
    this.initialized = true
  }

  static async generateApis(): Promise<void> {
    // No APIs — sub-modules mount their own
  }

  static async seed(): Promise<void> {
    // No data — sub-modules seed their own
  }
}
