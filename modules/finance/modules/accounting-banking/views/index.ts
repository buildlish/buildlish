/** Banking views — BankInstitution, BankConnection, BankSyncRun. */
type FM = Record<string, any>
const MOD = 'accounting-banking'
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

const institutionFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, legalName: { type: 'string' },
  countryCode: { type: 'string' }, bicSwift: { type: 'string' }, primaryCurrency: { type: 'string' },
  logoUrl: { type: 'string' }, brandColor: { type: 'color' }, website: { type: 'string' },
  availableProviders: { type: 'json' }, preferredProvider: { type: 'enum' },
  supportsTransactions: { type: 'boolean' }, supportsBalances: { type: 'boolean' },
  supportsPaymentInitiation: { type: 'boolean' }, popularityScore: { type: 'integer' },
  healthStatus: { type: 'enum' }, healthMessage: { type: 'string' },
  lastVerifiedAt: { type: 'datetime', readonly: true }, isActive: { type: 'boolean' },
}

const connectionFields: FM = {
  institutionId: { type: 'many2one', reference: 'acc_bank_institutions' },
  institutionCode: { type: 'string', readonly: true }, provider: { type: 'enum' },
  providerConnectionId: { type: 'string' }, displayName: { type: 'string' },
  connectionState: { type: 'enum' }, errorCode: { type: 'string', readonly: true },
  errorMessage: { type: 'string', readonly: true }, consecutiveFailures: { type: 'integer', readonly: true },
  lastSyncedAt: { type: 'datetime', readonly: true }, lastSuccessfulSyncAt: { type: 'datetime', readonly: true },
  nextRefreshAt: { type: 'datetime' }, refreshIntervalMinutes: { type: 'integer' },
  expiringConsentAt: { type: 'datetime' }, reauthorizedAt: { type: 'datetime' },
  webhookSubscriptionId: { type: 'string', readonly: true },
  connectedByUserId: { type: 'many2one', reference: 'users' },
  connectedAt: { type: 'datetime', readonly: true },
  accountsLinkedCount: { type: 'integer', readonly: true },
  transactionsSyncedCount: { type: 'integer', readonly: true },
}

const syncRunFields: FM = {
  connectionId: { type: 'many2one', reference: 'acc_bank_connections' },
  sequence: { type: 'integer' }, triggerSource: { type: 'enum' },
  triggeredByUserId: { type: 'many2one', reference: 'users' },
  state: { type: 'enum' }, startedAt: { type: 'datetime' }, completedAt: { type: 'datetime' },
  durationMs: { type: 'integer', readonly: true },
  accountsFetched: { type: 'integer', readonly: true }, balancesFetched: { type: 'integer', readonly: true },
  transactionsFetched: { type: 'integer', readonly: true }, transactionsNew: { type: 'integer', readonly: true },
  transactionsUpdated: { type: 'integer', readonly: true }, transactionsRemoved: { type: 'integer', readonly: true },
  errorCode: { type: 'string', readonly: true }, errorMessage: { type: 'string', readonly: true },
}

export const allBankingViews = [
  ...auto('bankinstitution', 'BankInstitution', institutionFields, 'healthStatus'),
  ...auto('bankconnection', 'BankConnection', connectionFields, 'connectionState'),
  ...auto('banksyncrun', 'BankSyncRun', syncRunFields, 'state'),
]

export { allBankingViews as allViews }
