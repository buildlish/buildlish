import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Provisions posting — books one provision movement when its state
 * transitions to `posted`.
 *
 *   ── provision_movement:posted (addition) ───────────────────────
 *     Dr  expense              amount
 *       Cr provision_liability  amount
 *
 *   ── (utilisation / release) ────────────────────────────────────
 *     direction='decrease' → Dr Liability / Cr Expense (or Cr Cash if
 *     utilisation against a real payment — that posts separately as a
 *     LeasePayment / DebtPayment).
 *
 *   ── (unwind_of_discount) ───────────────────────────────────────
 *     Dr finance_cost          amount
 *       Cr provision_liability  amount
 */
interface ProvisionMovementPayload {
  id: string
  provisionId: string
  movementKind?: string
  direction?: string
  movementDate?: string
  periodId?: string
  currencyCode?: string
  amount?: number | string
  amountCompany?: number | string
  state?: string
  // Denorms set by the engine via includes
  provisionCode?: string
  provisionKind?: string
  expenseAccountId?: string
  liabilityAccountId?: string
  financeCostAccountId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

const PROV_JOURNAL_CODE = 'PROV'

export const provisionMovementPostedRule: PostingRule = {
  code: 'provision.movement_posted',
  description: 'Provision movement posted → Dr Expense / Cr Provision liability (signed by direction)',
  events: ['acc_provision_movements:updated', 'provision_movement:posted'],
  priority: 100,

  matches: (payload: ProvisionMovementPayload, ctx) => {
    if (ctx.event === 'provision_movement:posted') return true
    return payload?.state === 'posted'
  },

  build: async (m: ProvisionMovementPayload): Promise<JournalEntrySpec[]> => {
    if (!m?.id) return []
    const amount = Number(m.amount || 0)
    if (amount <= 0) return []

    const dims = {
      departmentId: m.departmentId,
      projectId: m.projectId,
      branchId: m.branchId,
      analyticAccountId: m.analyticAccountId,
    }
    const isAddition = m.direction === 'increase' || m.movementKind === 'addition' || m.movementKind === 'opening_balance'
    const isUnwind = m.movementKind === 'unwind_of_discount'

    const expenseAccount = isUnwind ? m.financeCostAccountId : m.expenseAccountId
    const expensePurpose = isUnwind ? 'finance_cost' : 'provision_expense'

    const lines: JournalEntrySpec['lines'] = isAddition || isUnwind
      ? [
          { accountId: expenseAccount, accountPurpose: expenseAccount ? undefined : expensePurpose,
            description: `Provision ${m.movementKind} — ${m.provisionCode || m.provisionId}`,
            debit: amount, ...dims },
          { accountId: m.liabilityAccountId, accountPurpose: m.liabilityAccountId ? undefined : 'provision_liability',
            description: `Provision liability — ${m.provisionCode || m.provisionId}`,
            credit: amount, ...dims },
        ]
      : [
          // utilisation / release → reverse
          { accountId: m.liabilityAccountId, accountPurpose: m.liabilityAccountId ? undefined : 'provision_liability',
            description: `Provision ${m.movementKind} — ${m.provisionCode || m.provisionId}`,
            debit: amount, ...dims },
          { accountId: expenseAccount, accountPurpose: expenseAccount ? undefined : expensePurpose,
            description: `Provision expense reversal — ${m.provisionCode || m.provisionId}`,
            credit: amount, ...dims },
        ]

    return [{
      journalCode: PROV_JOURNAL_CODE,
      entryDate: m.movementDate,
      narration: `Provision ${m.movementKind} — ${m.provisionCode || m.provisionId}`,
      reference: `PROV/${m.provisionCode || m.provisionId}/${m.id.slice(0, 8)}`,
      currencyCode: m.currencyCode,
      periodId: m.periodId,
      sourceModel: 'acc_provision_movements',
      sourceRecordId: m.id,
      lines,
    }]
  },
}

export const provisionMovementReversedRule: PostingRule = {
  code: 'provision.movement_reversed',
  description: 'Provision movement reversed → mirror the posting',
  events: ['acc_provision_movements:updated', 'provision_movement:reversed'],
  priority: 110,

  matches: (payload: ProvisionMovementPayload, ctx) => {
    if (ctx.event === 'provision_movement:reversed') return true
    return payload?.state === 'reversed'
  },

  build: async (m: ProvisionMovementPayload): Promise<JournalEntrySpec[]> => {
    const original = await provisionMovementPostedRule.build(m, { event: 'provision_movement:posted', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Provision reversal — ${m.provisionCode || m.provisionId}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const provisionRules: PostingRule[] = [provisionMovementPostedRule, provisionMovementReversedRule]
