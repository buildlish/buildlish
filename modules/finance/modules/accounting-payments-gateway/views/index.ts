type FM = Record<string, any>
const MOD = 'accounting-payments-gateway'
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

const providerFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  logoUrl: { type: 'string' }, brandColor: { type: 'color' }, providerKind: { type: 'enum' },
  capabilities: { type: 'json' }, supportedCountries: { type: 'tags' },
  supportedCurrencies: { type: 'tags' }, supportedMethods: { type: 'tags' },
  feeModel: { type: 'json' }, settlementCadence: { type: 'enum' }, settlementCurrencyCode: { type: 'string' },
  docsUrl: { type: 'string' }, dashboardUrl: { type: 'string' },
  sandboxApiEndpoint: { type: 'string' }, productionApiEndpoint: { type: 'string' },
  pciCompliantSelfHosted: { type: 'boolean' }, requires3dsByLaw: { type: 'boolean' }, isActive: { type: 'boolean' },
}
const processorFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  providerId: { type: 'many2one', reference: 'acc_payment_providers' },
  providerCode: { type: 'string', readonly: true }, environment: { type: 'enum' },
  providerAccountId: { type: 'string' }, publishableKey: { type: 'string' },
  isDefaultForCollect: { type: 'boolean' }, isDefaultForDisburse: { type: 'boolean' },
  primaryCurrencyCode: { type: 'string' }, supportedCurrencies: { type: 'tags' },
  companyId: { type: 'many2one', reference: 'companies' },
  bankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  clearingAccountId: { type: 'many2one', reference: 'acc_accounts' },
  feeExpenseAccountId: { type: 'many2one', reference: 'acc_accounts' },
  journalId: { type: 'many2one', reference: 'acc_journals' },
  state: { type: 'enum' }, lastVerifiedAt: { type: 'datetime', readonly: true },
  errorMessage: { type: 'string', readonly: true },
  monthlyVolumeLimit: { type: 'decimal' }, perTxnLimit: { type: 'decimal' },
}
const sessionFields: FM = {
  code: { type: 'string' }, direction: { type: 'enum' }, sessionKind: { type: 'enum' },
  processorAccountId: { type: 'many2one', reference: 'acc_processor_accounts' },
  providerCode: { type: 'string', readonly: true },
  currencyCode: { type: 'string' }, amount: { type: 'decimal' }, feeAmount: { type: 'decimal' },
  netSettlementAmount: { type: 'decimal', readonly: true },
  method: { type: 'enum' }, cardBrand: { type: 'string' }, cardLast4: { type: 'string' },
  walletKind: { type: 'string' }, providerIntentId: { type: 'string' },
  providerCustomerId: { type: 'string' },
  counterpartyKind: { type: 'enum' }, partnerId: { type: 'many2one', reference: 'contacts' },
  customerEmail: { type: 'string' }, customerName: { type: 'string' },
  invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  state: { type: 'enum' }, initiatedAt: { type: 'datetime' },
  authorizedAt: { type: 'datetime', readonly: true }, capturedAt: { type: 'datetime', readonly: true },
  settledAt: { type: 'datetime', readonly: true }, failedAt: { type: 'datetime', readonly: true },
  failureCode: { type: 'string', readonly: true }, failureMessage: { type: 'string', readonly: true },
  riskScore: { type: 'decimal', readonly: true }, threeDsStatus: { type: 'enum' },
  hostedCheckoutUrl: { type: 'string' },
}
const eventFields: FM = {
  sessionId: { type: 'many2one', reference: 'acc_payment_sessions' },
  payoutId: { type: 'many2one', reference: 'acc_payouts' },
  refundOpId: { type: 'many2one', reference: 'acc_payment_refund_ops' },
  processorAccountId: { type: 'many2one', reference: 'acc_processor_accounts' },
  providerEventId: { type: 'string' }, providerEventType: { type: 'string' },
  canonicalKind: { type: 'enum' }, occurredAt: { type: 'datetime' }, receivedAt: { type: 'datetime' },
  signatureValid: { type: 'boolean' }, deliveryAttempt: { type: 'integer' },
  processingState: { type: 'enum' }, processedAt: { type: 'datetime', readonly: true },
  processingError: { type: 'string', readonly: true },
  appliedStateBefore: { type: 'string' }, appliedStateAfter: { type: 'string' },
}
const refundFields: FM = {
  code: { type: 'string' }, sessionId: { type: 'many2one', reference: 'acc_payment_sessions' },
  refundKind: { type: 'enum' }, currencyCode: { type: 'string' },
  amount: { type: 'decimal' }, feeRefunded: { type: 'decimal' }, feeAbsorbedByMerchant: { type: 'decimal' },
  reason: { type: 'string' }, providerRefundId: { type: 'string' },
  state: { type: 'enum' }, requestedAt: { type: 'datetime' },
  succeededAt: { type: 'datetime', readonly: true }, failedAt: { type: 'datetime', readonly: true },
  failureCode: { type: 'string', readonly: true }, failureMessage: { type: 'string', readonly: true },
  initiatedByUserId: { type: 'many2one', reference: 'users' },
  approvedByUserId: { type: 'many2one', reference: 'users' },
  approvalRunId: { type: 'many2one', reference: 'acc_approval_runs' },
  creditNoteInvoiceId: { type: 'many2one', reference: 'acc_invoices' },
}
const payoutFields: FM = {
  code: { type: 'string' },
  processorAccountId: { type: 'many2one', reference: 'acc_processor_accounts' },
  providerPayoutId: { type: 'string' }, payoutKind: { type: 'enum' },
  currencyCode: { type: 'string' }, grossAmount: { type: 'decimal' },
  feesTotal: { type: 'decimal' }, refundsTotal: { type: 'decimal' }, chargebacksTotal: { type: 'decimal' },
  reserveHeldAmount: { type: 'decimal' }, netAmount: { type: 'decimal' },
  expectedArrivalDate: { type: 'date' }, arrivedAt: { type: 'datetime', readonly: true },
  state: { type: 'enum' },
  destinationKind: { type: 'enum' },
  destinationBankAccountId: { type: 'many2one', reference: 'bank_accounts' },
  destinationPartnerId: { type: 'many2one', reference: 'contacts' },
  sessionCount: { type: 'integer', readonly: true }, statementDescriptor: { type: 'string' },
  bankStatementLineId: { type: 'many2one', reference: 'acc_bank_statement_lines' },
  isFullyReconciled: { type: 'boolean' },
}

export const allPaymentsGatewayViews = [
  ...auto('paymentprovider', 'PaymentProvider', providerFields, 'providerKind'),
  ...auto('processoraccount', 'ProcessorAccount', processorFields, 'state'),
  ...auto('paymentsession', 'PaymentSession', sessionFields, 'state'),
  ...auto('paymentevent', 'PaymentEvent', eventFields, 'processingState'),
  ...auto('paymentrefundop', 'PaymentRefundOp', refundFields, 'state'),
  ...auto('payout', 'Payout', payoutFields, 'state'),
]
export { allPaymentsGatewayViews as allViews }
