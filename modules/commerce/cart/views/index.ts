type FM = Record<string, any>
const MOD = 'commerce-cart'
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

const cartFields: FM = {
  code: { type: 'string' }, salesChannelId: { type: 'many2one', reference: 'commerce_sales_channels' },
  customerId: { type: 'many2one', reference: 'contacts' }, customerEmail: { type: 'string' },
  state: { type: 'enum' }, currencyCode: { type: 'string' }, regionId: { type: 'many2one', reference: 'commerce_regions' },
  subtotal: { type: 'decimal', readonly: true }, taxTotal: { type: 'decimal', readonly: true },
  discountTotal: { type: 'decimal', readonly: true }, shippingTotal: { type: 'decimal', readonly: true },
  grandTotal: { type: 'decimal', readonly: true }, itemCount: { type: 'integer', readonly: true },
  abandonedAt: { type: 'datetime' }, recoveredAt: { type: 'datetime' },
  expiresAt: { type: 'datetime' }, salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
}
const lineFields: FM = {
  cartId: { type: 'many2one', reference: 'commerce_carts' }, sequence: { type: 'integer' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  productName: { type: 'string' }, quantity: { type: 'decimal' },
  unitPrice: { type: 'decimal' }, lineTotal: { type: 'decimal' },
  discountAmount: { type: 'decimal' }, taxAmount: { type: 'decimal' },
  attributes: { type: 'json' }, customizations: { type: 'json' },
}
const addrFields: FM = {
  cartId: { type: 'many2one', reference: 'commerce_carts' }, addressKind: { type: 'enum' },
  firstName: { type: 'string' }, lastName: { type: 'string' },
  company: { type: 'string' }, addressLine1: { type: 'string' }, addressLine2: { type: 'string' },
  city: { type: 'string' }, postalCode: { type: 'string' }, countryCode: { type: 'string' },
  phone: { type: 'string' }, email: { type: 'string' },
}
const resvFields: FM = {
  cartId: { type: 'many2one', reference: 'commerce_carts' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  warehouseId: { type: 'many2one', reference: 'ops_warehouses' },
  quantity: { type: 'decimal' }, reservedAt: { type: 'datetime' }, expiresAt: { type: 'datetime' },
  state: { type: 'enum' },
}

export const allCartViews = [
  ...auto('cart', 'Cart', cartFields, 'state'),
  ...auto('cartline', 'CartLine', lineFields),
  ...auto('cartaddress', 'CartAddress', addrFields, 'addressKind'),
  ...auto('cartreservation', 'CartReservation', resvFields, 'state'),
]
export { allCartViews as allViews }
