type FM = Record<string, any>
const MOD = 'accounting-multi-book'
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

const bookFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  bookKind: { type: 'enum' }, standardsBasis: { type: 'enum' },
  companyId: { type: 'many2one', reference: 'companies' },
  presentationCurrencyCode: { type: 'string' }, functionalCurrencyCode: { type: 'string' },
  fiscalYearOffsetMonths: { type: 'integer' }, isPrimary: { type: 'boolean' }, isStatutory: { type: 'boolean' },
  journalScopeFilter: { type: 'json' }, cashOrAccrual: { type: 'enum' },
  softCloseAt: { type: 'date' }, hardCloseAt: { type: 'date' }, state: { type: 'enum' },
}
const policyFields: FM = {
  bookId: { type: 'many2one', reference: 'acc_accounting_books' },
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  policyDomain: { type: 'enum' }, settings: { type: 'json' }, scopeFilter: { type: 'json' },
  effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' },
  isActive: { type: 'boolean' }, priority: { type: 'integer' },
}
const mapFields: FM = {
  fromBookId: { type: 'many2one', reference: 'acc_accounting_books' },
  toBookId: { type: 'many2one', reference: 'acc_accounting_books' },
  fromAccountId: { type: 'many2one', reference: 'acc_accounts' },
  fromAccountCode: { type: 'string' }, fromAccountTypeCode: { type: 'string' },
  toAccountId: { type: 'many2one', reference: 'acc_accounts' },
  toAccountCode: { type: 'string' }, mappingKind: { type: 'enum' }, splitRule: { type: 'json' },
  effectiveFrom: { type: 'date' }, effectiveTo: { type: 'date' }, isActive: { type: 'boolean' },
}
const dualFields: FM = {
  sourceJournalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  sourceBookId: { type: 'many2one', reference: 'acc_accounting_books' },
  targetJournalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
  targetBookId: { type: 'many2one', reference: 'acc_accounting_books' },
  postingKind: { type: 'enum' },
  policyId: { type: 'many2one', reference: 'acc_book_policies' },
  postedAt: { type: 'datetime', readonly: true }, state: { type: 'enum' },
  failureMessage: { type: 'string', readonly: true },
}
const closeFields: FM = {
  code: { type: 'string' }, bookId: { type: 'many2one', reference: 'acc_accounting_books' },
  periodId: { type: 'many2one', reference: 'acc_accounting_periods' },
  closeRunId: { type: 'many2one', reference: 'acc_close_runs' },
  periodStartDate: { type: 'date' }, periodEndDate: { type: 'date' },
  state: { type: 'enum' }, softClosedAt: { type: 'datetime' }, hardClosedAt: { type: 'datetime' },
  closedByUserId: { type: 'many2one', reference: 'users' },
}

export const allMultiBookViews = [
  ...auto('accountingbook', 'AccountingBook', bookFields, 'state'),
  ...auto('bookpolicy', 'BookPolicy', policyFields, 'policyDomain'),
  ...auto('bookmapping', 'BookMapping', mapFields, 'mappingKind'),
  ...auto('dualposting', 'DualPosting', dualFields, 'state'),
  ...auto('bookcloserun', 'BookCloseRun', closeFields, 'state'),
]
export { allMultiBookViews as allViews }
