type FM = Record<string, any>
const MOD = 'commerce-promotions'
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

const promoFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  promoKind: { type: 'enum' }, discountKind: { type: 'enum' },
  discountValue: { type: 'decimal' }, currencyCode: { type: 'string' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' },
  state: { type: 'enum' }, maxRedemptions: { type: 'integer' },
  maxRedemptionsPerCustomer: { type: 'integer' },
  timesUsed: { type: 'integer', readonly: true }, totalDiscountIssued: { type: 'decimal', readonly: true },
  applicableProductIds: { type: 'json' }, applicableCategoryIds: { type: 'json' },
  applicableCustomerSegments: { type: 'json' },
  minimumCartTotal: { type: 'decimal' }, isStackable: { type: 'boolean' },
}
const ruleFields: FM = {
  promotionId: { type: 'many2one', reference: 'commerce_promotions' },
  ruleKind: { type: 'enum' }, conditionField: { type: 'string' },
  conditionOperator: { type: 'enum' }, conditionValue: { type: 'json' },
  sequence: { type: 'integer' },
}
const useFields: FM = {
  promotionId: { type: 'many2one', reference: 'commerce_promotions' },
  cartId: { type: 'many2one', reference: 'commerce_carts' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  customerId: { type: 'many2one', reference: 'contacts' },
  appliedAmount: { type: 'decimal' }, usedAt: { type: 'datetime' },
}

export const allPromotionsViews = [
  ...auto('promotion', 'Promotion', promoFields, 'state'),
  ...auto('promotionrule', 'PromotionRule', ruleFields, 'ruleKind'),
  ...auto('promotionuse', 'PromotionUse', useFields),
]
export { allPromotionsViews as allViews }
