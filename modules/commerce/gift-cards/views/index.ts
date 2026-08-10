type FM = Record<string, any>
const MOD = 'commerce-gift-cards'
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

const gcFields: FM = {
  code: { type: 'string' }, pin: { type: 'string' },
  initialValue: { type: 'decimal' }, currentBalance: { type: 'decimal' },
  currencyCode: { type: 'string' }, state: { type: 'enum' },
  issuedToContactId: { type: 'many2one', reference: 'contacts' },
  issuedToEmail: { type: 'string' }, issuedToName: { type: 'string' },
  issuedAt: { type: 'datetime' }, activatedAt: { type: 'datetime' }, expiresAt: { type: 'datetime' },
  cancelledAt: { type: 'datetime' }, cancelReason: { type: 'string' },
  originSalesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  isDigital: { type: 'boolean' }, isTransferable: { type: 'boolean' }, isReloadable: { type: 'boolean' },
  designTemplate: { type: 'string' }, message: { type: 'text' },
}
const redFields: FM = {
  giftCardId: { type: 'many2one', reference: 'commerce_gift_cards' },
  cartId: { type: 'many2one', reference: 'commerce_carts' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  state: { type: 'enum' }, redeemedAt: { type: 'datetime' }, voidedAt: { type: 'datetime' },
}

export const allGiftCardViews = [
  ...auto('giftcard', 'GiftCard', gcFields, 'state'),
  ...auto('giftcardredemption', 'GiftCardRedemption', redFields, 'state'),
]
export { allGiftCardViews as allViews }
