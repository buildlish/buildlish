import { ModelRegistry } from '@buildlish/core'
import type { TaxProvider, TaxProviderContext, TaxLineCalc } from '../registry/TaxProviderRegistry'

/**
 * ManualTax — built-in default. Reads Region.defaultTaxRate and
 * matching CommerceTaxRate rows; no external calls. Already
 * mirrors what PriceEngine does at snapshot time, but exposing
 * it as a TaxProvider lets the cart's checkout pipeline ask one
 * service the question "what's the actual line tax for THIS
 * destination?" without duplicating logic.
 */
export const ManualTax: TaxProvider = {
  code: 'manual',
  displayName: 'Manual / region-rate',
  countries: [],

  async calculate(line, address, ctx: TaxProviderContext): Promise<TaxLineCalc> {
    const region = ctx.region
    if (!region) {
      return { rate: 0, amount: 0 }
    }

    // Specificity ranking: country + category > category > generic.
    const TaxRate: any = ModelRegistry.get('commerce_tax_rates')
    if (TaxRate) {
      const rows: any[] = await TaxRate.findAll({
        where: { regionId: region.id, isActive: true }, limit: 50,
      }).catch(() => [])
      const country = String(address?.countryCode || '').toLowerCase()
      const ranked = rows
        .map((r) => {
          let score = 0
          if (r.countryCode && r.countryCode.toLowerCase() === country) score += 4
          if (r.productCategoryId && line.productCategoryId === r.productCategoryId) score += 2
          if (r.customerGroupId && line.customerGroupId === r.customerGroupId) score += 2
          if (!r.countryCode && !r.productCategoryId && !r.customerGroupId) score += 1
          return { row: r, score }
        })
        .sort((a, b) => b.score - a.score)
      if (ranked.length > 0 && ranked[0].score > 0) {
        const rate = Number(ranked[0].row.rate || 0)
        const subtotal = Number(line.subtotalAmount ?? 0)
        return { rate, amount: round2(subtotal * rate) }
      }
    }

    const rate = Number(region.defaultTaxRate || 0)
    const subtotal = Number(line.subtotalAmount ?? 0)
    return { rate, amount: round2(subtotal * rate) }
  },
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}
