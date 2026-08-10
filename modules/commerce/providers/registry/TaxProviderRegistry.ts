/**
 * TaxProviderRegistry — compute tax on a cart.
 *
 * Per-line tax calc is more accurate than a single region-level
 * rate (different products have different tax categories — food
 * zero-rated, alcohol higher VAT, digital goods etc.). The cart's
 * Region picks the provider; PriceEngine asks for per-line rates
 * AT TIME OF ADD (snapshot pattern).
 *
 * Two methods:
 *   • calculate(line, address) — returns the tax rate + amount for one
 *                                cart line given a destination address
 *   • verifyAddress(address)   — optional — TaxJar / Avalara support
 *                                address validation for accurate rates
 *
 * Built-in `manual` provider just reads Region.defaultTaxRate /
 * CommerceTaxRate rows; advanced providers (TaxJar, Avalara) hit
 * their own APIs.
 */

export interface TaxLineCalc {
  rate: number                          // 0.15 = 15%
  amount: number                        // currency amount
  jurisdiction?: string                 // 'SA-RUH'
  category?: string                     // 'food' / 'standard' / 'reduced'
}

export interface TaxProviderContext {
  config: Record<string, unknown>
  region?: any
}

export interface TaxProvider {
  code: string
  displayName: string
  countries: string[]

  calculate(line: any, address: any, ctx: TaxProviderContext): Promise<TaxLineCalc>
  verifyAddress?(address: any, ctx: TaxProviderContext): Promise<{ valid: boolean; suggestions?: any[] }>
}

class Registry {
  private byCode = new Map<string, TaxProvider>()

  register(provider: TaxProvider): void {
    this.byCode.set(provider.code, provider)
  }

  get(code: string): TaxProvider | null {
    return this.byCode.get(code) ?? null
  }

  all(): TaxProvider[] {
    return Array.from(this.byCode.values())
  }
}

export const TaxProviderRegistry = new Registry()
