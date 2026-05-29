import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Sales commission posting rules.
 *
 *   ── commission:accrued (earn) ───────────────────────────────────
 *     Dr 'sales_commission_expense'   netAccrualAmount
 *       Cr 'commission_accrual_liability'   netAccrualAmount
 *
 *   ── commission:accrued (clawback) ───────────────────────────────
 *     accrualKind='clawback' → netAccrualAmount is *negative*; the
 *     same entry shape applies, so it naturally reverses.
 *
 *   ── commission:paid ─────────────────────────────────────────────
 *     Dr 'commission_accrual_liability'   netPaidAmount
 *       Cr 'cash'                          netPaidAmount
 *     (Disbursement flow — usually routed through accounting-bill-pay
 *     or payroll, in which case those modules emit the cash leg and
 *     this rule only books the liability release.)
 *
 *   ── commission:reversed ─────────────────────────────────────────
 *     Reverses the accrual entry.
 *
 * Multi-rep splits: when a CommissionAccrual is split across multiple
 * reps, the engine emits one event per CommissionSplit (each carrying
 * its own netAmount); each split gets its own journal entry tagged
 * with the rep's analytic dimension. That keeps the per-rep
 * profitability report a simple SUM.
 */

const COMMISSION_JOURNAL_CODE = 'COM'

interface CommissionAccrualPayload {
  id: string
  code?: string
  planId?: string
  assignmentId?: string
  accrualKind?: 'earn' | 'clawback' | 'adjustment' | 'spiff_bonus' | 'override_manager' | 'team_bonus' | 'true_up'
  triggeredAt?: string
  triggerEvent?: string
  currencyCode?: string
  netAccrualAmount?: number | string
  grossEarnedAmount?: number | string
  basisAmount?: number | string
  state?: string

  // Linkage echo (commission engine populates these so the rule can pick a rep / team)
  salesRepUserId?: string
  salesTeamId?: string
  analyticAccountId?: string                       // resolved from plan.analyticAccountId or team.analyticAccountId
  departmentId?: string
  projectId?: string
  branchId?: string
  partnerId?: string                               // partner referrer (when accrualKind = partner_referral)
  campaignId?: string                              // utm campaign id, when commission stemmed from a campaign-attributed deal

  salesOrderId?: string
  invoiceId?: string
  paymentId?: string
}

export const commissionAccruedRule: PostingRule = {
  code: 'commission.accrued',
  description: 'Commission accrued → Dr Commission Expense, Cr Commission Liability',
  events: ['ops_commission_accruals:created', 'commission:accrued'],
  priority: 100,

  matches: (payload: CommissionAccrualPayload, ctx) => {
    if (ctx.event === 'commission:accrued') return true
    // On model:created, only post when the row has been promoted to 'approved' or later.
    return ['approved', 'locked_for_payout', 'paid'].includes(payload?.state || '')
  },

  build: async (acc: CommissionAccrualPayload): Promise<JournalEntrySpec[]> => {
    if (!acc?.id) return []
    const amount = Number(acc.netAccrualAmount || 0)
    if (amount === 0) return []

    // Determine sign — clawback rows carry negative netAccrualAmount,
    // so the natural debit/credit flow already reverses. We always
    // emit the same shape (Dr expense / Cr liability); negative
    // amounts produce a contra-entry.
    const dr = amount >= 0 ? amount : 0
    const cr = amount < 0 ? -amount : 0

    const lines: JournalEntrySpec['lines'] = [
      {
        accountPurpose: 'sales_commission_expense',
        description: `Commission — ${acc.code || acc.id}${acc.accrualKind ? ` (${acc.accrualKind})` : ''}`,
        debit: dr,
        credit: cr,
        partnerId: acc.partnerId,
        analyticAccountId: acc.analyticAccountId,
        departmentId: acc.departmentId,
        projectId: acc.projectId,
        branchId: acc.branchId,
        campaignId: acc.campaignId,
      },
      {
        accountPurpose: 'commission_accrual_liability',
        description: `Commission liability — ${acc.code || acc.id}`,
        credit: dr,
        debit: cr,
        partnerId: acc.partnerId,
        analyticAccountId: acc.analyticAccountId,
        departmentId: acc.departmentId,
      },
    ]

    return [{
      journalCode: COMMISSION_JOURNAL_CODE,
      entryDate: acc.triggeredAt,
      narration: `Commission accrual — ${acc.code || acc.id}`,
      reference: acc.code || acc.id,
      currencyCode: acc.currencyCode,
      sourceModel: 'ops_commission_accruals',
      sourceRecordId: acc.id,
      lines,
    }]
  },
}

export const commissionPaidRule: PostingRule = {
  code: 'commission.paid',
  description: 'Commission paid → Dr Commission Liability, Cr Cash',
  events: ['ops_commission_payouts:updated', 'commission:paid'],
  priority: 100,

  matches: (payload: any, ctx) => {
    if (ctx.event === 'commission:paid') return true
    return payload?.state === 'paid'
  },

  build: async (po: any): Promise<JournalEntrySpec[]> => {
    if (!po?.id) return []
    const amount = Number(po.netAmount || 0)
    if (amount <= 0) return []

    // When the disbursement is routed via accounting-bill-pay or payroll,
    // that module owns the cash leg and we only release the liability.
    // Detect via `payoutVia`.
    const routedViaExternal = po.payoutVia === 'separate_payment_run' || po.payoutVia === 'payroll_addition'

    const lines: JournalEntrySpec['lines'] = [
      {
        accountPurpose: 'commission_accrual_liability',
        description: `Commission liability release — ${po.code || po.id}`,
        debit: amount,
        partnerId: po.salesRepUserId ? undefined : po.partnerId,
        analyticAccountId: po.analyticAccountId,
        departmentId: po.departmentId,
      },
    ]

    if (!routedViaExternal) {
      lines.push({
        accountPurpose: 'cash',
        description: `Cash — commission payout ${po.code || po.id}`,
        credit: amount,
      })
    } else {
      // Mirror leg: liability moves to wages/payables to await external clearance.
      lines.push({
        accountPurpose: po.payoutVia === 'payroll_addition' ? 'wages_payable' : 'ap',
        description: `Awaiting ${po.payoutVia === 'payroll_addition' ? 'payroll' : 'bill-pay'} disbursement`,
        credit: amount,
        partnerId: po.partnerId,
      })
    }

    return [{
      journalCode: COMMISSION_JOURNAL_CODE,
      entryDate: po.paidAt || po.payoutDate,
      narration: `Commission payout — ${po.code || po.id}`,
      reference: po.code || po.id,
      currencyCode: po.currencyCode,
      sourceModel: 'ops_commission_payouts',
      sourceRecordId: po.id,
      lines,
    }]
  },
}

export const commissionReversedRule: PostingRule = {
  code: 'commission.reversed',
  description: 'Commission accrual reversed → reverse the accrual entry',
  events: ['ops_commission_accruals:updated', 'commission:reversed'],
  priority: 110,

  matches: (payload: CommissionAccrualPayload, ctx) => {
    if (ctx.event === 'commission:reversed') return true
    return payload?.state === 'reversed' || payload?.state === 'cancelled'
  },

  build: async (acc: CommissionAccrualPayload): Promise<JournalEntrySpec[]> => {
    const original = await commissionAccruedRule.build(acc, { event: 'commission:accrued', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Commission reversal — ${acc.code || acc.id}`,
      lines: spec.lines.map((l) => ({
        ...l,
        debit: l.credit || 0,
        credit: l.debit || 0,
      })),
    }))
  },
}

export const commissionRules: PostingRule[] = [
  commissionAccruedRule,
  commissionPaidRule,
  commissionReversedRule,
]
