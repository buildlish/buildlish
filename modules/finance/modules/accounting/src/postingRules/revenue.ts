import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * ASC 606 / IFRS 15 revenue recognition posting.
 *
 *   ── recognition_step:posted ────────────────────────────────────
 *     Dr  deferred_revenue      amount   (drains the contract liability)
 *       Cr revenue              amount   (recognises top-line revenue)
 *
 *   Multi-dim: analytic + project + department + salesperson copied
 *   from the obligation so per-team revenue reports work without joins.
 *
 *   ── recognition_step:reversed ──────────────────────────────────
 *   Mirror.
 */
interface RecognitionStepPayload {
  id: string
  scheduleId: string
  obligationId: string
  contractId: string
  sequence: number
  stepKind?: string
  scheduledDate?: string
  periodId?: string
  currencyCode?: string
  amount?: number | string
  state?: string
  // Denorms
  contractCode?: string
  obligationName?: string
  customerId?: string
  revenueAccountId?: string
  deferredRevenueAccountId?: string
  salespersonId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

const REV_JOURNAL_CODE = 'REV'

export const recognitionStepPostedRule: PostingRule = {
  code: 'revenue.step_posted',
  description: 'Revenue recognition step posted → Dr Deferred revenue, Cr Revenue',
  events: ['acc_recognition_steps:updated', 'recognition_step:posted'],
  priority: 100,

  matches: (payload: RecognitionStepPayload, ctx) => {
    if (ctx.event === 'recognition_step:posted') return true
    return payload?.state === 'posted'
  },

  build: async (s: RecognitionStepPayload): Promise<JournalEntrySpec[]> => {
    if (!s?.id) return []
    const amount = Number(s.amount || 0)
    if (amount <= 0) return []

    const dims = {
      partnerId: s.customerId,
      departmentId: s.departmentId,
      projectId: s.projectId,
      branchId: s.branchId,
      analyticAccountId: s.analyticAccountId,
    }

    return [{
      journalCode: REV_JOURNAL_CODE,
      entryDate: s.scheduledDate,
      narration: `Revenue recognition — ${s.contractCode || s.contractId} (${s.obligationName || s.obligationId}) period ${s.sequence}`,
      reference: `REV/${s.contractCode || s.contractId}/${s.sequence}`,
      currencyCode: s.currencyCode,
      periodId: s.periodId,
      sourceModel: 'acc_recognition_steps',
      sourceRecordId: s.id,
      lines: [
        {
          accountId: s.deferredRevenueAccountId,
          accountPurpose: s.deferredRevenueAccountId ? undefined : 'deferred_revenue',
          description: `Deferred revenue release — ${s.contractCode || s.contractId}`,
          debit: amount, ...dims,
        },
        {
          accountId: s.revenueAccountId,
          accountPurpose: s.revenueAccountId ? undefined : 'sales_revenue',
          description: `Revenue — ${s.obligationName || s.obligationId}`,
          credit: amount, ...dims,
        },
      ],
    }]
  },
}

export const recognitionStepReversedRule: PostingRule = {
  code: 'revenue.step_reversed',
  description: 'Recognition step reversed → mirror the posting',
  events: ['acc_recognition_steps:updated', 'recognition_step:reversed'],
  priority: 110,

  matches: (payload: RecognitionStepPayload, ctx) => {
    if (ctx.event === 'recognition_step:reversed') return true
    return payload?.state === 'reversed'
  },

  build: async (s: RecognitionStepPayload): Promise<JournalEntrySpec[]> => {
    const original = await recognitionStepPostedRule.build(s, { event: 'recognition_step:posted', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Revenue reversal — ${s.contractCode || s.contractId} period ${s.sequence}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const revenueRules: PostingRule[] = [recognitionStepPostedRule, recognitionStepReversedRule]
