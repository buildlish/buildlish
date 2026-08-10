type FM = Record<string, any>
const MOD = 'commerce-providers'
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
      card: { header: f.code ? 'code' : 'id', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const cfgFields: FM = {
  code: { type: 'string' }, providerKind: { type: 'enum' }, providerCode: { type: 'string' },
  region: { type: 'string' }, salesChannelId: { type: 'many2one', reference: 'commerce_sales_channels' },
  isActive: { type: 'boolean' }, environment: { type: 'enum' },
  apiKey: { type: 'string' }, webhookUrl: { type: 'string' },
  settings: { type: 'json' }, capabilities: { type: 'json' },
}
const sessFields: FM = {
  code: { type: 'string' }, providerConfigId: { type: 'many2one', reference: 'commerce_provider_configs' },
  cartId: { type: 'many2one', reference: 'commerce_carts' },
  state: { type: 'enum' }, amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  providerSessionId: { type: 'string' }, clientSecret: { type: 'string' },
  hostedCheckoutUrl: { type: 'string' }, returnUrl: { type: 'string' },
  initiatedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  failureCode: { type: 'string' }, failureMessage: { type: 'string' },
}
const shipFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  providerConfigId: { type: 'many2one', reference: 'commerce_provider_configs' },
  regionId: { type: 'many2one', reference: 'commerce_regions' },
  carrierCode: { type: 'string' }, serviceLevel: { type: 'string' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  estimatedDays: { type: 'integer' }, isActive: { type: 'boolean' },
  taxIncluded: { type: 'boolean' }, requiresAddress: { type: 'boolean' },
}

export const allProvidersViews = [
  ...auto('providerconfig', 'ProviderConfig', cfgFields, 'providerKind'),
  ...auto('paymentsession', 'PaymentSession', sessFields, 'state'),
  ...auto('shippingoption', 'ShippingOption', shipFields),
]
export { allProvidersViews as allViews }
