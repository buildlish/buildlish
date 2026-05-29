import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Debt management posting — handles drawdowns, principal/interest
 * payments, and accrued interest from DebtPayment + DebtSchedule rows.
 *
 *   ── debt_payment:settled (paymentKind='drawdown') ──────────────
 *     Dr  cash               principal       (received funds)
 *       Cr debt_liability     principal
 *
 *   ── debt_payment:settled (principal_repayment / interest_payment / fee_payment) ──
 *     Dr  debt_liability     principalAmount
 *     Dr  interest_expense   interestAmount
 *     Dr  finance_cost       feeAmount
 *       Cr cash               totalAmount
 *
 *   ── debt_schedule:posted (accrual — interest accrued but unpaid) ─
 *     Dr  interest_expense           interestAccrued
 *       Cr accrued_interest_payable    interestAccrued
 *
 *   ── debt_payment:reversed ──────────────────────────────────────
 *   Mirror.
 */
interface DebtPaymentPayload {
  id: string
  code?: string
  instrumentId: string
  scheduleId?: string
  paymentKind?: string
  valueDate?: string
  currencyCode?: string
  principalAmount?: number | string
  interestAmount?: number | string
  feeAmount?: number | string
  totalAmount?: number | string
  state?: string
  // Denorms
  instrumentCode?: string
  debtLiabilityAccountId?: string
  accruedInterestAccountId?: string
  interestExpenseAccountId?: string
  feeExpenseAccountId?: string
  cashAccountId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

interface DebtSchedulePayload {
  id: string
  instrumentId: string
  sequence: number
  scheduledDate?: string
  periodId?: string
  currencyCode?: string
  interestAccrued?: number | string
  state?: string
  // Denorms
  instrumentCode?: string
  accruedInterestAccountId?: string
  interestExpenseAccountId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

const DEBT_JOURNAL_CODE = 'DEBT'

export const debtPaymentSettledRule: PostingRule = {
  code: 'debt.payment_settled',
  description: 'Debt payment settled → drawdown or principal/interest split posting',
  events: ['acc_debt_payments:updated', 'debt_payment:settled'],
  priority: 100,

  matches: (payload: DebtPaymentPayload, ctx) => {
    if (ctx.event === 'debt_payment:settled') return true
    return payload?.state === 'settled' || payload?.state === 'reconciled'
  },

  build: async (p: DebtPaymentPayload): Promise<JournalEntrySpec[]> => {
    if (!p?.id) return []
    const principal = Number(p.principalAmount || 0)
    const interest = Number(p.interestAmount || 0)
    const fee = Number(p.feeAmount || 0)
    const total = Number(p.totalAmount || 0)
    if (total <= 0) return []

    const dims = {
      departmentId: p.departmentId,
      projectId: p.projectId,
      branchId: p.branchId,
      analyticAccountId: p.analyticAccountId,
    }

    const lines: JournalEntrySpec['lines'] = []
    const isDraw = p.paymentKind === 'drawdown' || p.paymentKind === 'rollover'

    if (isDraw) {
      lines.push({
        accountId: p.cashAccountId,
        accountPurpose: p.cashAccountId ? undefined : 'cash',
        description: `Loan drawdown — ${p.instrumentCode || p.instrumentId}`,
        debit: total, ...dims,
      })
      lines.push({
        accountId: p.debtLiabilityAccountId,
        accountPurpose: p.debtLiabilityAccountId ? undefined : 'debt_liability',
        description: `Loan principal — ${p.instrumentCode || p.instrumentId}`,
        credit: total, ...dims,
      })
    } else {
      if (principal > 0) {
        lines.push({
          accountId: p.debtLiabilityAccountId,
          accountPurpose: p.debtLiabilityAccountId ? undefined : 'debt_liability',
          description: `Principal repayment — ${p.instrumentCode || p.instrumentId}`,
          debit: principal, ...dims,
        })
      }
      if (interest > 0) {
        lines.push({
          accountId: p.interestExpenseAccountId,
          accountPurpose: p.interestExpenseAccountId ? undefined : 'interest_expense',
          description: `Interest expense — ${p.instrumentCode || p.instrumentId}`,
          debit: interest, ...dims,
        })
      }
      if (fee > 0) {
        lines.push({
          accountId: p.feeExpenseAccountId,
          accountPurpose: p.feeExpenseAccountId ? undefined : 'finance_cost',
          description: `Finance fee — ${p.instrumentCode || p.instrumentId}`,
          debit: fee, ...dims,
        })
      }
      lines.push({
        accountId: p.cashAccountId,
        accountPurpose: p.cashAccountId ? undefined : 'cash',
        description: `Debt service payment — ${p.instrumentCode || p.instrumentId}`,
        credit: total, ...dims,
      })
    }

    return [{
      journalCode: DEBT_JOURNAL_CODE,
      entryDate: p.valueDate,
      narration: `Debt ${p.paymentKind || 'payment'} — ${p.instrumentCode || p.instrumentId}`,
      reference: p.code || p.id,
      currencyCode: p.currencyCode,
      sourceModel: 'acc_debt_payments',
      sourceRecordId: p.id,
      lines,
    }]
  },
}

export const debtInterestAccrualRule: PostingRule = {
  code: 'debt.interest_accrued',
  description: 'Debt schedule posted (accrual) → Dr Interest expense / Cr Accrued interest payable',
  events: ['acc_debt_schedules:updated', 'debt_schedule:posted'],
  priority: 105,

  matches: (payload: DebtSchedulePayload, ctx) => {
    if (ctx.event === 'debt_schedule:posted') return true
    return payload?.state === 'posted'
  },

  build: async (s: DebtSchedulePayload): Promise<JournalEntrySpec[]> => {
    if (!s?.id) return []
    const interest = Number(s.interestAccrued || 0)
    if (interest <= 0) return []

    const dims = {
      departmentId: s.departmentId,
      projectId: s.projectId,
      branchId: s.branchId,
      analyticAccountId: s.analyticAccountId,
    }

    return [{
      journalCode: DEBT_JOURNAL_CODE,
      entryDate: s.scheduledDate,
      narration: `Interest accrual — ${s.instrumentCode || s.instrumentId} period ${s.sequence}`,
      reference: `DEBT/${s.instrumentCode || s.instrumentId}/ACR/${s.sequence}`,
      currencyCode: s.currencyCode,
      periodId: s.periodId,
      sourceModel: 'acc_debt_schedules',
      sourceRecordId: s.id,
      lines: [
        {
          accountId: s.interestExpenseAccountId,
          accountPurpose: s.interestExpenseAccountId ? undefined : 'interest_expense',
          description: `Interest expense — ${s.instrumentCode || s.instrumentId}`,
          debit: interest, ...dims,
        },
        {
          accountId: s.accruedInterestAccountId,
          accountPurpose: s.accruedInterestAccountId ? undefined : 'accrued_interest_payable',
          description: `Accrued interest payable — ${s.instrumentCode || s.instrumentId}`,
          credit: interest, ...dims,
        },
      ],
    }]
  },
}

export const debtPaymentReversedRule: PostingRule = {
  code: 'debt.payment_reversed',
  description: 'Debt payment reversed → mirror the posting',
  events: ['acc_debt_payments:updated', 'debt_payment:reversed'],
  priority: 110,

  matches: (payload: DebtPaymentPayload, ctx) => {
    if (ctx.event === 'debt_payment:reversed') return true
    return ['reversed', 'cancelled'].includes(payload?.state || '')
  },

  build: async (p: DebtPaymentPayload): Promise<JournalEntrySpec[]> => {
    const original = await debtPaymentSettledRule.build(p, { event: 'debt_payment:settled', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Debt payment reversal — ${p.instrumentCode || p.instrumentId}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const debtRules: PostingRule[] = [debtPaymentSettledRule, debtInterestAccrualRule, debtPaymentReversedRule]
