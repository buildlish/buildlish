type FM = Record<string, any>
const MOD = 'accounting-expense'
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

// Generic field maps — pulling top-level scalars/refs from each model.
// Since the engine reads schemas at runtime, these field decls are mostly type+reference hints.

const claimFields: FM = {
  code: { type: 'string' }, name: { type: 'string' },
  employeeUserId: { type: 'many2one', reference: 'users' },
  submittedAt: { type: 'datetime' }, periodFrom: { type: 'date' }, periodTo: { type: 'date' },
  currencyCode: { type: 'string' },
  totalAmount: { type: 'decimal', readonly: true }, reimbursableAmount: { type: 'decimal', readonly: true },
  approvedAmount: { type: 'decimal', readonly: true }, paidAmount: { type: 'decimal', readonly: true },
  state: { type: 'enum' }, projectId: { type: 'many2one', reference: 'projects' },
  departmentId: { type: 'many2one', reference: 'hr_departments' },
  approverUserId: { type: 'many2one', reference: 'users' }, notes: { type: 'text' },
}
const lineFields: FM = {
  claimId: { type: 'many2one', reference: 'acc_expense_claims' }, sequence: { type: 'integer' },
  description: { type: 'string' }, expenseDate: { type: 'date' },
  categoryCode: { type: 'string' }, accountId: { type: 'many2one', reference: 'acc_accounts' },
  vendorId: { type: 'many2one', reference: 'contacts' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  taxAmount: { type: 'decimal' }, totalAmount: { type: 'decimal' },
  paymentMethod: { type: 'enum' }, isReimbursable: { type: 'boolean' },
  receiptDocumentId: { type: 'string' }, projectId: { type: 'many2one', reference: 'projects' },
  state: { type: 'enum' },
}
const policyFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  appliesToDepartmentIds: { type: 'json' }, appliesToRoleCodes: { type: 'json' },
  perDayCap: { type: 'decimal' }, perTripCap: { type: 'decimal' }, perCategoryCap: { type: 'json' },
  receiptRequiredAbove: { type: 'decimal' }, mileageRatePerKm: { type: 'decimal' },
  approvalThreshold: { type: 'decimal' }, isActive: { type: 'boolean' },
}
const cardFields: FM = {
  code: { type: 'string' }, holderUserId: { type: 'many2one', reference: 'users' },
  cardLast4: { type: 'string' }, cardBrand: { type: 'string' },
  issuerProvider: { type: 'string' }, providerCardId: { type: 'string' },
  currencyCode: { type: 'string' }, monthlyLimit: { type: 'decimal' }, perTxnLimit: { type: 'decimal' },
  state: { type: 'enum' }, activatedAt: { type: 'datetime' }, suspendedAt: { type: 'datetime' },
}
const cardTxnFields: FM = {
  cardId: { type: 'many2one', reference: 'acc_expense_cards' },
  providerTxnId: { type: 'string' }, txnDate: { type: 'date' }, postedDate: { type: 'date' },
  merchantName: { type: 'string' }, amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  mccCode: { type: 'string' }, state: { type: 'enum' },
  expenseLineId: { type: 'many2one', reference: 'acc_expense_lines' },
}
const approvalFields: FM = {
  claimId: { type: 'many2one', reference: 'acc_expense_claims' }, sequence: { type: 'integer' },
  approverUserId: { type: 'many2one', reference: 'users' }, decision: { type: 'enum' },
  decidedAt: { type: 'datetime' }, comment: { type: 'text' },
}
const reimbFields: FM = {
  code: { type: 'string' }, claimId: { type: 'many2one', reference: 'acc_expense_claims' },
  amount: { type: 'decimal' }, currencyCode: { type: 'string' },
  payoutMethod: { type: 'enum' }, paymentRunId: { type: 'many2one', reference: 'acc_payment_runs' },
  state: { type: 'enum' }, paidAt: { type: 'datetime', readonly: true },
  journalEntryId: { type: 'many2one', reference: 'acc_journal_entries' },
}

export const allExpenseViews = [
  ...auto('expensepolicy', 'ExpensePolicy', policyFields),
  ...auto('expensecard', 'ExpenseCard', cardFields, 'state'),
  ...auto('expensecardtxn', 'ExpenseCardTxn', cardTxnFields, 'state'),
  ...auto('expenseclaim', 'ExpenseClaim', claimFields, 'state'),
  ...auto('expenseline', 'ExpenseLine', lineFields, 'state'),
  ...auto('expenseapproval', 'ExpenseApproval', approvalFields, 'decision'),
  ...auto('expensereimbursement', 'ExpenseReimbursement', reimbFields, 'state'),
]
export { allExpenseViews as allViews }
