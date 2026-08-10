type FM = Record<string, any>
const MOD = 'cpq'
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
      card: { header: f.code ? 'code' : (f.name ? 'name' : (f.label ? 'label' : 'id')), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const cfgFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  productTemplateId: { type: 'many2one', reference: 'ops_product_templates' },
  configuratorKind: { type: 'enum' }, layoutHint: { type: 'enum' },
  requiresQuoteApproval: { type: 'boolean' }, allowsCustomLineItems: { type: 'boolean' },
  enforceVariantMatch: { type: 'boolean' }, targetSalesChannel: { type: 'enum' },
  helpVideoUrl: { type: 'string' }, helpDocumentUrl: { type: 'string' }, previewImageUrl: { type: 'string' },
  version: { type: 'integer' }, state: { type: 'enum' },
  timesQuoted: { type: 'integer', readonly: true },
  timesOrdered: { type: 'integer', readonly: true },
  conversionRatePct: { type: 'decimal', readonly: true },
  averageQuoteValue: { type: 'decimal', readonly: true }, currencyCode: { type: 'string' },
  ownerUserId: { type: 'many2one', reference: 'users' }, tags: { type: 'tags' },
}
const optFields: FM = {
  configuratorId: { type: 'many2one', reference: 'cpq_configurators' },
  code: { type: 'string' }, label: { type: 'string' }, helperText: { type: 'text' },
  sequence: { type: 'integer' }, stepNumber: { type: 'integer' }, groupName: { type: 'string' },
  optionKind: { type: 'enum' },
  productAttributeId: { type: 'many2one', reference: 'ops_attributes' },
  defaultVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  defaultValue: { type: 'string' }, isRequired: { type: 'boolean' },
  isHidden: { type: 'boolean' }, isReadOnly: { type: 'boolean' },
  minValue: { type: 'decimal' }, maxValue: { type: 'decimal' },
  minLength: { type: 'integer' }, maxLength: { type: 'integer' },
  priceImpactKind: { type: 'enum' }, priceImpactAmount: { type: 'decimal' }, priceImpactPct: { type: 'decimal' },
  pricingTierId: { type: 'many2one', reference: 'cpq_pricing_tiers' },
  addsCatalogVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  imageUrl: { type: 'string' }, iconName: { type: 'string' }, tooltip: { type: 'string' },
}
const ruleFields: FM = {
  configuratorId: { type: 'many2one', reference: 'cpq_configurators' },
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  ruleKind: { type: 'enum' }, whenExpression: { type: 'text' },
  overridePriceAmount: { type: 'decimal' }, discountPctApplied: { type: 'decimal' },
  warningMessage: { type: 'string' }, blockReason: { type: 'string' }, severity: { type: 'enum' },
  priority: { type: 'integer' }, stopFurtherRules: { type: 'boolean' },
  timesTriggered: { type: 'integer', readonly: true }, isActive: { type: 'boolean' },
}
const tierFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  productTemplateId: { type: 'many2one', reference: 'ops_product_templates' },
  productVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  productCategoryId: { type: 'many2one', reference: 'ops_product_categories' },
  tierKind: { type: 'enum' },
  minQuantity: { type: 'decimal' }, maxQuantity: { type: 'decimal' },
  minCommitmentMonths: { type: 'integer' },
  customerSegmentName: { type: 'string' }, partnerTierName: { type: 'string' },
  countryCode: { type: 'string' }, currencyCode: { type: 'string' },
  appliesFrom: { type: 'date' }, appliesTo: { type: 'date' }, salesChannelCode: { type: 'string' },
  pricingKind: { type: 'enum' }, flatPrice: { type: 'decimal' },
  discountPct: { type: 'decimal' }, discountAmount: { type: 'decimal' },
  upliftPct: { type: 'decimal' }, formulaExpression: { type: 'string' },
  priority: { type: 'integer' }, isActive: { type: 'boolean' },
}
const bundleFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  configuratorId: { type: 'many2one', reference: 'cpq_configurators' },
  ruleKind: { type: 'enum' },
  addedVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  addedTemplateId: { type: 'many2one', reference: 'ops_product_templates' },
  addedDescription: { type: 'string' },
  addedQuantityFormula: { type: 'string' }, addedQuantityDefault: { type: 'decimal' },
  addedPricingKind: { type: 'enum' },
  addedPriceAmount: { type: 'decimal' }, addedPricePct: { type: 'decimal' },
  minSubtotalToTrigger: { type: 'decimal' }, maxSubtotalToTrigger: { type: 'decimal' },
  whenExpression: { type: 'text' }, isOptional: { type: 'boolean' },
  isPreselectedWhenOptional: { type: 'boolean' }, isCustomerVisibleOnQuote: { type: 'boolean' },
  priority: { type: 'integer' }, timesTriggered: { type: 'integer', readonly: true }, isActive: { type: 'boolean' },
}
const apprFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  configuratorId: { type: 'many2one', reference: 'cpq_configurators' },
  triggerKind: { type: 'enum' },
  thresholdNumber: { type: 'decimal' }, thresholdMarginPct: { type: 'decimal' },
  thresholdAmount: { type: 'decimal' }, currencyCode: { type: 'string' },
  triggerExpression: { type: 'text' }, approverRole: { type: 'enum' },
  specificApproverUserId: { type: 'many2one', reference: 'users' },
  approvalPolicyId: { type: 'many2one', reference: 'acc_approval_policies' },
  requiresJustificationFromSeller: { type: 'boolean' }, autoApproveBelowThreshold: { type: 'boolean' },
  priority: { type: 'integer' }, timesTriggered: { type: 'integer', readonly: true }, isActive: { type: 'boolean' },
}
const facetFields: FM = {
  salesOrderLineId: { type: 'many2one', reference: 'ops_sales_order_lines' },
  salesOrderId: { type: 'many2one', reference: 'ops_sales_orders' },
  configuratorId: { type: 'many2one', reference: 'cpq_configurators' },
  configuratorVersion: { type: 'integer', readonly: true },
  derivedVariantId: { type: 'many2one', reference: 'ops_product_variants' },
  listPrice: { type: 'decimal', readonly: true }, netPrice: { type: 'decimal', readonly: true },
  totalDiscountPct: { type: 'decimal', readonly: true },
  totalDiscountAmount: { type: 'decimal', readonly: true },
  estimatedUnitCost: { type: 'decimal', readonly: true },
  estimatedMarginPct: { type: 'decimal', readonly: true },
  estimatedMarginAmount: { type: 'decimal', readonly: true },
  currencyCode: { type: 'string' }, approvalState: { type: 'enum' },
  approvalRunId: { type: 'many2one', reference: 'acc_approval_runs' },
  approvalJustification: { type: 'text' },
  sellerNotes: { type: 'text' }, customerNotes: { type: 'text' },
  locked: { type: 'boolean' }, locale: { type: 'string' },
}

export const allCpqViews = [
  ...auto('cpqconfigurator', 'CpqConfigurator', cfgFields, 'state'),
  ...auto('cpqoption', 'CpqOption', optFields, 'optionKind'),
  ...auto('cpqoptionrule', 'CpqOptionRule', ruleFields, 'ruleKind'),
  ...auto('cpqpricingtier', 'CpqPricingTier', tierFields, 'tierKind'),
  ...auto('cpqbundlerule', 'CpqBundleRule', bundleFields, 'ruleKind'),
  ...auto('cpqapprovalrule', 'CpqApprovalRule', apprFields, 'triggerKind'),
  ...auto('cpqquotelinefacet', 'CpqQuoteLineFacet', facetFields, 'approvalState'),
]
export { allCpqViews as allViews }
