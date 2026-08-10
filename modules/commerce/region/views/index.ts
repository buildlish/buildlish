type FM = Record<string, any>
const MOD = 'commerce-region'
const auto = (id: string, model: string, f: FM, k?: string) => [
  { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
    definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
  { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
    definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
      layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
]

const regionFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  defaultCurrencyCode: { type: 'string' }, defaultLanguage: { type: 'string' },
  pricesIncludeTax: { type: 'boolean' }, allowOnlyRegistered: { type: 'boolean' },
  isActive: { type: 'boolean' }, sequence: { type: 'integer' },
}
const rcFields: FM = {
  regionId: { type: 'many2one', reference: 'commerce_regions' }, countryCode: { type: 'string' },
  isDefault: { type: 'boolean' }, taxRequired: { type: 'boolean' },
}
const currencyFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, symbol: { type: 'string' },
  decimals: { type: 'integer' }, isActive: { type: 'boolean' },
  exchangeRate: { type: 'decimal' }, exchangeRateAsOf: { type: 'datetime' },
}
const taxFields: FM = {
  regionId: { type: 'many2one', reference: 'commerce_regions' },
  code: { type: 'string' }, name: { type: 'string' },
  ratePct: { type: 'decimal' }, isInclusive: { type: 'boolean' },
  appliesToProductCategoryIds: { type: 'json' }, effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' },
}

export const allRegionViews = [
  ...auto('commerceregion', 'Region', regionFields),
  ...auto('commerceregioncountry', 'RegionCountry', rcFields),
  ...auto('commercecurrency', 'Currency', currencyFields),
  ...auto('commercetaxrate', 'TaxRate', taxFields),
]
export { allRegionViews as allViews }
