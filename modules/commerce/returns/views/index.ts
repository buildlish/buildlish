type FM = Record<string, any>
const MOD = 'commerce-returns'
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

const retFields: FM = {
  code: { type: 'string' }, salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  customerId: { type: 'many2one', reference: 'contacts' }, customerEmail: { type: 'string' },
  state: { type: 'enum' }, requestedAt: { type: 'datetime' }, approvedAt: { type: 'datetime' },
  receivedAt: { type: 'datetime' }, refundedAt: { type: 'datetime' },
  refundMethod: { type: 'enum' }, refundAmount: { type: 'decimal' },
  restockingFee: { type: 'decimal' }, shippingRefundAmount: { type: 'decimal' },
  currencyCode: { type: 'string' }, notes: { type: 'text' },
  approverUserId: { type: 'many2one', reference: 'users' },
  returnShippingMethod: { type: 'string' }, returnTrackingNumber: { type: 'string' },
}
const retLineFields: FM = {
  returnId: { type: 'many2one', reference: 'commerce_returns' }, sequence: { type: 'integer' },
  salesOrderLineId: { type: 'many2one', reference: 'ops_sales_order_lines' },
  variantId: { type: 'many2one', reference: 'ops_product_variants' },
  quantity: { type: 'decimal' }, refundAmount: { type: 'decimal' },
  reasonId: { type: 'many2one', reference: 'commerce_return_reasons' },
  conditionOnReceipt: { type: 'enum' }, restockable: { type: 'boolean' },
  notes: { type: 'string' },
}
const reasonFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  reasonKind: { type: 'enum' }, customerFacing: { type: 'boolean' },
  defaultRestockingFeePct: { type: 'decimal' }, sequence: { type: 'integer' }, isActive: { type: 'boolean' },
}

export const allReturnsViews = [
  ...auto('commercereturn', 'Return', retFields, 'state'),
  ...auto('commercereturnline', 'ReturnLine', retLineFields),
  ...auto('commercereturnreason', 'ReturnReason', reasonFields, 'reasonKind'),
]
export { allReturnsViews as allViews }
