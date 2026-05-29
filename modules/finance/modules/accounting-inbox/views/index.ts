/** Inbox views — InboxItem, InboxConnection, InboxBlocklist, MatchCandidate. */
type FM = Record<string, any>
const MOD = 'accounting-inbox'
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
      card: { header: f.fileName ? 'fileName' : f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const inboxItemFields: FM = {
  code: { type: 'string' }, sourceChannel: { type: 'enum' },
  connectionId: { type: 'many2one', reference: 'acc_inbox_connections' },
  senderEmail: { type: 'string' }, senderName: { type: 'string' }, senderDomain: { type: 'string' },
  emailSubject: { type: 'string' }, fileName: { type: 'string' }, fileSize: { type: 'integer' },
  mimeType: { type: 'string' }, pageCount: { type: 'integer' }, previewUrl: { type: 'string' },
  documentKind: { type: 'enum' }, state: { type: 'enum' },
  receivedAt: { type: 'datetime' }, analyzedAt: { type: 'datetime' }, matchedAt: { type: 'datetime' },
  extractedVendorName: { type: 'string' }, extractedDocumentNumber: { type: 'string' },
  extractedDate: { type: 'date' }, extractedDueDate: { type: 'date' },
  extractedTotalAmount: { type: 'decimal' }, extractedTaxAmount: { type: 'decimal' },
  extractedCurrencyCode: { type: 'string' }, extractionConfidence: { type: 'json', readonly: true },
  aiModelId: { type: 'string', readonly: true },
  aiSuggestedCategoryId: { type: 'many2one', reference: 'acc_account_types' },
  aiSuggestedAccountId: { type: 'many2one', reference: 'acc_accounts' },
  aiSuggestedPartnerId: { type: 'many2one', reference: 'contacts' },
  linkedItemKind: { type: 'enum' },
  bankStatementLineId: { type: 'many2one', reference: 'acc_bank_statement_lines' },
  invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  duplicateOfItemId: { type: 'many2one', reference: 'acc_inbox_items' },
  assignedToUserId: { type: 'many2one', reference: 'users' },
  reviewerNotes: { type: 'string' }, priority: { type: 'enum' }, tags: { type: 'tags' },
}

const inboxConnectionFields: FM = {
  provider: { type: 'enum' }, displayName: { type: 'string' },
  forwardingAddress: { type: 'string' }, customDomain: { type: 'string' },
  providerAccountEmail: { type: 'string' }, tokenExpiresAt: { type: 'datetime' },
  imapHost: { type: 'string' }, imapPort: { type: 'integer' }, imapUsername: { type: 'string' },
  imapUseTls: { type: 'boolean' }, imapMailbox: { type: 'string' },
  labelFilters: { type: 'tags' }, folderFilters: { type: 'tags' },
  senderAllowlist: { type: 'tags' }, senderBlocklist: { type: 'tags' },
  subjectKeywords: { type: 'tags' }, attachmentMinBytes: { type: 'integer' },
  connectionState: { type: 'enum' }, errorMessage: { type: 'string', readonly: true },
  consecutiveFailures: { type: 'integer', readonly: true },
  lastSyncedAt: { type: 'datetime', readonly: true }, nextRefreshAt: { type: 'datetime' },
  refreshIntervalMinutes: { type: 'integer' },
  itemsCaptured: { type: 'integer', readonly: true }, itemsAutoMatched: { type: 'integer', readonly: true },
  itemsFlaggedSpam: { type: 'integer', readonly: true },
}

const blocklistFields: FM = {
  connectionId: { type: 'many2one', reference: 'acc_inbox_connections' },
  blockKind: { type: 'enum' }, matchValue: { type: 'string' }, matchMode: { type: 'enum' },
  reason: { type: 'enum' }, expiresAt: { type: 'datetime' },
  hitCount: { type: 'integer', readonly: true }, lastHitAt: { type: 'datetime', readonly: true },
  addedByUserId: { type: 'many2one', reference: 'users' }, notes: { type: 'string' },
}

const matchCandidateFields: FM = {
  matchRunId: { type: 'many2one', reference: 'acc_match_runs' },
  ruleId: { type: 'many2one', reference: 'acc_match_rules' },
  sourceKind: { type: 'enum' }, sourceId: { type: 'string' },
  inboxItemId: { type: 'many2one', reference: 'acc_inbox_items' },
  bankStatementLineId: { type: 'many2one', reference: 'acc_bank_statement_lines' },
  targetKind: { type: 'enum' }, targetId: { type: 'string' },
  targetInvoiceId: { type: 'many2one', reference: 'acc_invoices' },
  targetPaymentId: { type: 'many2one', reference: 'acc_payments' },
  ruleSource: { type: 'enum' }, aiModelId: { type: 'string' },
  amountScore: { type: 'decimal', readonly: true }, currencyScore: { type: 'decimal', readonly: true },
  dateScore: { type: 'decimal', readonly: true }, nameScore: { type: 'decimal', readonly: true },
  referenceScore: { type: 'decimal', readonly: true },
  confidenceScore: { type: 'decimal', readonly: true },
  decision: { type: 'enum' }, decidedByUserId: { type: 'many2one', reference: 'users' },
  decidedAt: { type: 'datetime' }, decisionReason: { type: 'string' },
  matchSetId: { type: 'many2one', reference: 'acc_reconciliations' },
  expiresAt: { type: 'datetime' },
}

export const allInboxViews = [
  ...auto('inboxitem', 'InboxItem', inboxItemFields, 'state'),
  ...auto('inboxconnection', 'InboxConnection', inboxConnectionFields, 'connectionState'),
  ...auto('inboxblocklist', 'InboxBlocklist', blocklistFields),
  ...auto('matchcandidate', 'MatchCandidate', matchCandidateFields, 'decision'),
]

export { allInboxViews as allViews }
