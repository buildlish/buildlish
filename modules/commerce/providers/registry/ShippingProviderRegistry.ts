/**
 * ShippingProviderRegistry — quote, label-print, and track shipments.
 *
 * 3 methods:
 *   • quote(cart, address)      — return rate options for the cart's
 *                                  weight/dims + destination
 *   • createLabel(order, rate)  — buy + print the label (returns URL +
 *                                  tracking number)
 *   • track(trackingNumber)     — provider-side delivery events
 *
 * Each provider declares which countries it serves so the
 * shipping-method picker only shows what's actually usable.
 */

export interface ShippingRate {
  /** Stable rate id from the carrier — for createLabel call back. */
  rateId: string
  carrierCode: string
  serviceLevel: string             // 'standard' | 'express' | 'overnight'
  amount: number
  currency: string
  estimatedDays?: number
  metadata?: Record<string, unknown>
}

export interface ShippingLabel {
  trackingNumber: string
  labelUrl: string
  carrierCode: string
  cost: number
  currency: string
  rawResponse?: unknown
}

export interface ShippingTrackEvent {
  status: 'pending' | 'in_transit' | 'out_for_delivery' | 'delivered' | 'exception' | 'returned'
  description?: string
  occurredAt?: string
  location?: string
}

export interface ShippingProviderContext {
  config: Record<string, unknown>
  region?: any
}

export interface ShippingProvider {
  code: string
  displayName: string
  /** ISO 3166-1 alpha-2 codes the provider serves. Empty = global. */
  countries: string[]

  quote(cart: any, shippingAddress: any, ctx: ShippingProviderContext): Promise<ShippingRate[]>
  createLabel(order: any, rateId: string, ctx: ShippingProviderContext): Promise<ShippingLabel>
  track(trackingNumber: string, ctx: ShippingProviderContext): Promise<ShippingTrackEvent[]>
}

class Registry {
  private byCode = new Map<string, ShippingProvider>()

  register(provider: ShippingProvider): void {
    this.byCode.set(provider.code, provider)
  }

  get(code: string): ShippingProvider | null {
    return this.byCode.get(code) ?? null
  }

  all(): ShippingProvider[] {
    return Array.from(this.byCode.values())
  }

  forCountry(countryCode: string): ShippingProvider[] {
    return this.all().filter((p) => p.countries.length === 0 || p.countries.includes(countryCode.toLowerCase()))
  }
}

export const ShippingProviderRegistry = new Registry()
