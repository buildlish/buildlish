type FM = Record<string, any>
const MOD = 'accounting-recurring'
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
      card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const planFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  planKind: { type: 'enum' }, billingCadence: { type: 'enum' },
  trialDays: { type: 'integer' }, currencyCode: { type: 'string' },
  basePrice: { type: 'decimal' }, setupFee: { type: 'decimal' },
  taxIncluded: { type: 'boolean' }, isActive: { type: 'boolean' },
  proRatePolicy: { type: 'enum' }, gracePeriodDays: { type: 'integer' },
  autoRenew: { type: 'boolean' }, defaultPaymentTermId: { type: 'many2one', reference: 'acc_payment_terms' },
  defaultJournalId: { type: 'many2one', reference: 'acc_journals' },
  effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' },
}
const planItemFields: FM = {
  planId: { type: 'many2one', reference: 'acc_recurring_plans' }, sequence: { type: 'integer' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  description: { type: 'string' }, pricingKind: { type: 'enum' },
  unitPrice: { type: 'decimal' }, quantity: { type: 'decimal' },
  meterCode: { type: 'string' }, accountPurpose: { type: 'string' },
  taxIds: { type: 'json' }, currencyCode: { type: 'string' },
}
const subFields: FM = {
  code: { type: 'string' }, planId: { type: 'many2one', reference: 'acc_recurring_plans' },
  customerId: { type: 'many2one', reference: 'contacts' },
  contactId: { type: 'many2one', reference: 'contacts' },
  state: { type: 'enum' }, startedAt: { type: 'date' }, currentPeriodStart: { type: 'date' },
  currentPeriodEnd: { type: 'date' }, nextBillingDate: { type: 'date' },
  cancelledAt: { type: 'datetime' }, cancelReason: { type: 'string' },
  pausedAt: { type: 'datetime' }, expiresAt: { type: 'date' },
  currencyCode: { type: 'string' }, mrr: { type: 'decimal', readonly: true },
  arr: { type: 'decimal', readonly: true },
  totalInvoicedAmount: { type: 'decimal', readonly: true },
  totalPaidAmount: { type: 'decimal', readonly: true },
  customerNotes: { type: 'text' }, autoRenew: { type: 'boolean' },
}
const subItemFields: FM = {
  subscriptionId: { type: 'many2one', reference: 'acc_subscriptions' }, sequence: { type: 'integer' },
  planItemId: { type: 'many2one', reference: 'acc_recurring_plan_items' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  description: { type: 'string' }, unitPrice: { type: 'decimal' }, quantity: { type: 'decimal' },
  currencyCode: { type: 'string' }, state: { type: 'enum' },
}
const usageFields: FM = {
  subscriptionId: { type: 'many2one', reference: 'acc_subscriptions' },
  subscriptionItemId: { type: 'many2one', reference: 'acc_subscription_items' },
  meterCode: { type: 'string' }, eventDate: { type: 'datetime' },
  quantity: { type: 'decimal' }, idempotencyKey: { type: 'string' },
  state: { type: 'enum' }, processedAt: { type: 'datetime', readonly: true },
  invoiceLineId: { type: 'string' },
}
const billingRunFields: FM = {
  code: { type: 'string' }, billingDate: { type: 'date' },
  runKind: { type: 'enum' }, state: { type: 'enum' },
  startedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  subscriptionsProcessed: { type: 'integer', readonly: true },
  invoicesCreated: { type: 'integer', readonly: true },
  totalAmountInvoiced: { type: 'decimal', readonly: true },
  errorCount: { type: 'integer', readonly: true }, errorSummary: { type: 'text' },
}

export const allRecurringViews = [
  ...auto('recurringplan', 'RecurringPlan', planFields, 'isActive'),
  ...auto('recurringplanitem', 'RecurringPlanItem', planItemFields),
  ...auto('subscription', 'Subscription', subFields, 'state'),
  ...auto('subscriptionitem', 'SubscriptionItem', subItemFields, 'state'),
  ...auto('usageevent', 'UsageEvent', usageFields, 'state'),
  ...auto('billingrun', 'BillingRun', billingRunFields, 'state'),
]
export { allRecurringViews as allViews }
