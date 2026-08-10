/**
 * Default approval policies shipped out-of-box. Tenants override or add
 * their own. Three tiers: low (≤10k auto), mid (10k–100k finance mgr),
 * high (>100k CFO).
 */
export default {
  model: 'acc_approval_policies',
  noupdate: false,
  records: [
    {
      xmlid: 'acc.approval_invoice_amount_tier',
      code: 'invoice_amount_tier', name: 'Vendor bill — amount-tiered approval',
      description: 'Routes vendor bills based on amount: team lead → finance mgr → CFO.',
      appliesToModels: ['acc_invoices'],
      matchPredicate: { mode: 'all', clauses: [{ field: 'documentType', op: '=', value: 'vendor_bill' }] },
      triggerEvent: 'on_post_request',
      flowKind: 'tiered_by_amount',
      steps: [
        { id: 's1', resolver: 'amount_tier',
          tiers: [
            { max: 10000,   roleCode: 'team_lead',       slaHours: 24 },
            { max: 100000,  roleCode: 'finance_manager', slaHours: 48, escalateToRoleCode: 'cfo' },
            { max: null,    roleCode: 'cfo',             slaHours: 72 },
          ] },
      ],
      requireComment: false, rejectStopsFlow: true, allowDelegation: true,
      defaultStepSlaHours: 48,
      onApproveAction: 'auto_post', onRejectAction: 'return_to_draft',
      isActive: true, priority: 100,
    },
    {
      xmlid: 'acc.approval_payment_run_dual',
      code: 'payment_run_dual_control', name: 'Payment run — dual control',
      description: 'Every payment run requires both finance manager and CFO sign-off.',
      appliesToModels: ['acc_payment_runs'],
      matchPredicate: null,
      triggerEvent: 'on_payment_request',
      flowKind: 'parallel_all',
      steps: [
        { id: 's1', resolver: 'parallel_all',
          branches: [
            { resolver: 'role', roleCode: 'finance_manager', slaHours: 24 },
            { resolver: 'role', roleCode: 'cfo',             slaHours: 24 },
          ] },
      ],
      requireComment: true, requireComment2fa: true,
      rejectStopsFlow: true,
      onApproveAction: 'auto_pay', onRejectAction: 'return_to_draft',
      isActive: true, priority: 100,
    },
    {
      xmlid: 'acc.approval_journal_entry_post',
      code: 'journal_entry_post', name: 'Manual journal entry — controller review',
      description: 'Manual JEs above 5k require controller approval before posting.',
      appliesToModels: ['acc_journal_entries'],
      matchPredicate: { mode: 'all', clauses: [
        { field: 'totalDebit', op: '>=', value: 5000 },
        { field: 'sourceModel', op: '=', value: null },
      ] },
      triggerEvent: 'on_post_request',
      flowKind: 'sequential',
      steps: [
        { id: 's1', resolver: 'role', roleCode: 'controller', slaHours: 24, escalateToRoleCode: 'cfo' },
      ],
      requireComment: true, rejectStopsFlow: true,
      onApproveAction: 'auto_post', onRejectAction: 'return_to_draft',
      isActive: true, priority: 100,
    },
    {
      xmlid: 'acc.approval_budget_change',
      code: 'budget_change', name: 'Budget revision — owner + CFO',
      description: 'Mid-year budget revisions require owner + CFO approval.',
      appliesToModels: ['acc_budget_revisions'],
      matchPredicate: { mode: 'all', clauses: [{ field: 'revisionKind', op: 'in', value: ['reforecast', 'reallocation', 'top_up', 'cut'] }] },
      triggerEvent: 'on_submit',
      flowKind: 'sequential',
      steps: [
        { id: 's1', resolver: 'role', roleCode: 'budget_owner',  slaHours: 48 },
        { id: 's2', resolver: 'role', roleCode: 'cfo',           slaHours: 48 },
      ],
      requireComment: true, rejectStopsFlow: true, allowDelegation: true,
      isActive: true, priority: 100,
    },
    {
      xmlid: 'acc.approval_expense_claim',
      code: 'expense_claim', name: 'Expense claim — manager + finance',
      description: 'Employee expense claims route to manager then finance.',
      appliesToModels: ['acc_expense_claims'],
      matchPredicate: null,
      triggerEvent: 'on_submit',
      flowKind: 'sequential',
      steps: [
        { id: 's1', resolver: 'manager_chain', slaHours: 48, escalateToRoleCode: 'finance_manager' },
        { id: 's2', resolver: 'role', roleCode: 'finance_manager', slaHours: 24 },
      ],
      autoApproveIfSelfSubmitter: false, allowDelegation: true,
      onApproveAction: 'release_hold', onRejectAction: 'return_to_draft',
      isActive: true, priority: 100,
    },
  ],
}
