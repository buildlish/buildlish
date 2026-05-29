type FM = Record<string, any>
const MOD = 'accounting-tax-returns'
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

const tmplFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  taxKind: { type: 'enum' }, countryCode: { type: 'string' }, jurisdictionCode: { type: 'string' },
  cadence: { type: 'enum' }, filingDeadlineDays: { type: 'integer' },
  boxes: { type: 'json' }, summaryFormulas: { type: 'json' },
  authorityIntegration: { type: 'enum' }, authorityEndpoint: { type: 'string' },
  effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' }, isActive: { type: 'boolean' },
}
const returnFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  templateId: { type: 'many2one', reference: 'acc_tax_return_templates' },
  companyId: { type: 'many2one', reference: 'companies' },
  taxpayerNumber: { type: 'string' }, taxpayerName: { type: 'string' },
  periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' }, filingDeadline: { type: 'date' },
  countryCode: { type: 'string' }, jurisdictionCode: { type: 'string' },
  state: { type: 'enum' },
  computedAt: { type: 'datetime', readonly: true }, reviewedAt: { type: 'datetime', readonly: true },
  reviewedByUserId: { type: 'many2one', reference: 'users' },
  submittedAt: { type: 'datetime', readonly: true },
  submittedByUserId: { type: 'many2one', reference: 'users' },
  currencyCode: { type: 'string' }, netTaxPayable: { type: 'decimal', readonly: true },
  totalSales: { type: 'decimal', readonly: true }, totalPurchases: { type: 'decimal', readonly: true },
  totalOutputTax: { type: 'decimal', readonly: true }, totalInputTax: { type: 'decimal', readonly: true },
  totalAdjustments: { type: 'decimal', readonly: true }, paidAmount: { type: 'decimal' },
  paymentJournalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  supersedesReturnId: { type: 'many2one', reference: 'acc_tax_returns' },
  isAmendment: { type: 'boolean' }, amendmentReason: { type: 'text' },
}
const lineFields: FM = {
  returnId: { type: 'many2one', reference: 'acc_tax_returns' }, sequence: { type: 'integer' },
  boxCode: { type: 'string' }, boxLabel: { type: 'string' }, boxGroup: { type: 'string' },
  lineKind: { type: 'enum' }, sourceFilter: { type: 'json' }, sourceFormula: { type: 'json' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' },
  baseAmount: { type: 'decimal' }, taxAmount: { type: 'decimal' }, quantity: { type: 'decimal' },
  computedAmount: { type: 'decimal', readonly: true }, overrideAmount: { type: 'decimal' },
  overrideReason: { type: 'string' }, contributingEntryCount: { type: 'integer', readonly: true },
  isReadOnly: { type: 'boolean' },
}
const subFields: FM = {
  returnId: { type: 'many2one', reference: 'acc_tax_returns' }, sequence: { type: 'integer' },
  channel: { type: 'enum' }, authorityRefNumber: { type: 'string' },
  authorityAcknowledgementId: { type: 'string' },
  submittedAt: { type: 'datetime', readonly: true }, acknowledgedAt: { type: 'datetime', readonly: true },
  state: { type: 'enum' }, payloadFormat: { type: 'enum' },
  payloadUrl: { type: 'string' }, responsePayloadUrl: { type: 'string' },
  rejectionCode: { type: 'string' }, rejectionMessage: { type: 'text' },
  submittedByUserId: { type: 'many2one', reference: 'users' },
}
const adjFields: FM = {
  returnId: { type: 'many2one', reference: 'acc_tax_returns' }, boxCode: { type: 'string' },
  adjustmentKind: { type: 'enum' }, direction: { type: 'enum' },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' }, taxImpact: { type: 'decimal' },
  relatedInvoiceId: { type: 'many2one', reference: 'acc_invoices' },
  relatedJournalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  state: { type: 'enum' }, approvedByUserId: { type: 'many2one', reference: 'users' },
  approvedAt: { type: 'datetime', readonly: true }, rationale: { type: 'text' },
}

export const allTaxReturnsViews = [
  ...auto('taxreturntemplate', 'TaxReturnTemplate', tmplFields, 'cadence'),
  ...auto('taxreturn', 'TaxReturn', returnFields, 'state'),
  ...auto('taxreturnline', 'TaxReturnLine', lineFields),
  ...auto('taxreturnsubmission', 'TaxReturnSubmission', subFields, 'state'),
  ...auto('taxreturnadjustment', 'TaxReturnAdjustment', adjFields, 'state'),
]
export { allTaxReturnsViews as allViews }
