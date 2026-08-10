type FM = Record<string, any>
const MOD = 'commerce-sales-channels'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.code ? 'code' : 'name', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const channelFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  channelKind: { type: 'enum' }, regionId: { type: 'many2one', reference: 'commerce_regions' },
  storefrontUrl: { type: 'string' }, brandColor: { type: 'color' }, logoUrl: { type: 'string' },
  defaultCurrencyCode: { type: 'string' }, defaultLanguage: { type: 'string' },
  warehouseId: { type: 'many2one', reference: 'ops_warehouses' },
  salesTeamId: { type: 'many2one', reference: 'ops_sales_teams' },
  isActive: { type: 'boolean' }, customerOnly: { type: 'boolean' },
  productCount: { type: 'integer', readonly: true }, ordersLast30d: { type: 'integer', readonly: true },
  revenueLast30d: { type: 'decimal', readonly: true },
}
const cpFields: FM = {
  salesChannelId: { type: 'many2one', reference: 'commerce_sales_channels' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  isVisible: { type: 'boolean' }, priceOverride: { type: 'decimal' },
  compareAtPrice: { type: 'decimal' }, currencyCode: { type: 'string' },
  channelSku: { type: 'string' }, customAttributes: { type: 'json' },
}

export const allSalesChannelsViews = [
  ...auto('saleschannel', 'SalesChannel', channelFields, 'channelKind'),
  ...auto('channelproduct', 'ChannelProduct', cpFields),
]
export { allSalesChannelsViews as allViews }
