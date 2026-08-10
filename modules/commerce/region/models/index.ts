import { ModelRegistry } from '@buildlish/core'
import { Currency } from './Currency.model'
import { Region } from './Region.model'
import { RegionCountry } from './RegionCountry.model'
import { TaxRate } from './TaxRate.model'

export { Currency, Region, RegionCountry, TaxRate }

export async function registerRegionModels(): Promise<void> {
  ModelRegistry.register('commerce_currencies',        Currency)
  ModelRegistry.register('commerce_regions',           Region)
  ModelRegistry.register('commerce_region_countries',  RegionCountry)
  ModelRegistry.register('commerce_tax_rates',         TaxRate)
}
