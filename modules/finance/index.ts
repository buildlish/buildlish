/**
 * Finance — umbrella module.
 *
 * No models or APIs of its own — exists purely as the organisational
 * parent for the finance sub-modules under `./modules/`:
 *
 *   accounting                — GL core, journals, accounts, taxes, periods
 *   accounting-assets         — depreciation, disposals (split from `assets`)
 *   accounting-banking        — bank statements, reconciliation, imports
 *   accounting-budgets        — budget vs actual
 *   accounting-cashflow       — cashflow forecasting
 *   accounting-close          — period close workflows
 *   accounting-consolidation  — multi-entity consolidation
 *   accounting-einvoicing     — ZATCA / Peppol / FatturaPA
 *   accounting-expense        — expense reports, mileage
 *   accounting-fx             — FX rates, revaluation
 *   accounting-inbox          — bill/receipt OCR inbox
 *   accounting-lease          — IFRS 16 / ASC 842 leases
 *   accounting-recurring      — recurring journal templates
 *   accounting-revenue        — revenue recognition (ASC 606 / IFRS 15)
 *   accounting-tax-returns    — sales-tax / VAT return filings
 *   assets                    — fixed-asset register (standalone)
 *   invoicing                 — customer + vendor invoicing
 *   ledger                    — append-only general-ledger helpers
 *
 * Each child uses `code: "@<id>"` (e.g. `@accounting`) to opt out of
 * the umbrella's auto-namespacing. That preserves their global code so
 * the 17+ modules that depend on `"accounting"` keep resolving without
 * a manifest sweep. The grouping is purely organisational; consumers
 * import them by the same code as before.
 */
import { logger } from '@buildlish/core'

export class FinanceModule {
  private static initialized = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[Finance] Umbrella module ready — sub-modules load independently')
    this.initialized = true
  }

  static async generateApis(): Promise<void> {
    // No APIs — sub-modules mount their own
  }

  static async seed(): Promise<void> {
    // No data — sub-modules seed their own
  }
}
