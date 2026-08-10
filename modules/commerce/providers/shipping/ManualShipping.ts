import type { ShippingProvider, ShippingProviderContext, ShippingRate, ShippingLabel } from '../registry/ShippingProviderRegistry'

/**
 * ManualShipping — built-in default. Merchant defines flat rate
 * options in `config.rates`; labels are operator-printed out of
 * band (they paste their own carrier label number into the order).
 *
 * Config shape:
 *   {
 *     rates: [
 *       { id: 'standard', label: 'Standard (3-5 days)', amount: 25, currency: 'SAR', estimatedDays: 4 },
 *       { id: 'express',  label: 'Express (1-2 days)',  amount: 60, currency: 'SAR', estimatedDays: 1 }
 *     ]
 *   }
 */
export const ManualShipping: ShippingProvider = {
  code: 'manual',
  displayName: 'Manual / flat-rate',
  countries: [],

  async quote(cart, _address, ctx: ShippingProviderContext): Promise<ShippingRate[]> {
    const cfg = ctx.config as { rates?: Array<{ id: string; label: string; amount: number; currency?: string; estimatedDays?: number }> }
    const rates = Array.isArray(cfg.rates) ? cfg.rates : []
    return rates.map((r) => ({
      rateId: r.id,
      carrierCode: 'manual',
      serviceLevel: r.label,
      amount: Number(r.amount ?? 0),
      currency: r.currency || cart.currencyCode || 'USD',
      estimatedDays: r.estimatedDays,
    }))
  },

  async createLabel(_order, rateId): Promise<ShippingLabel> {
    return {
      trackingNumber: `MANUAL-${Date.now()}-${rateId}`,
      labelUrl: '',
      carrierCode: 'manual',
      cost: 0,
      currency: 'USD',
    }
  },

  async track(): Promise<any[]> {
    // Operator updates tracking out of band; nothing to fetch.
    return []
  },
}
