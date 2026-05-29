import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Depreciation posting — books one period's depreciation from a
 * DepreciationStep row when it transitions to `posted`.
 *
 *   Dr depreciation_expense  amount
 *     Cr accumulated_depreciation  amount
 *
 * The amount, asset linkage, and per-asset GL accounts come from the
 * step + its parent plan + asset. Analytic tags route by asset
 * department/project/branch so per-cost-center reports work.
 */
interface DepreciationStepPayload {
  id: string
  planId: string
  assetId: string
  sequence: number
  stepKind?: string
  scheduledDate?: string
  periodId?: string
  currencyCode?: string
  depreciationAmount?: number | string
  state?: string
  postedAt?: string
  // Resolved by the engine via includes — denormalised:
  assetCode?: string
  expenseAccountId?: string
  accumulatedAccountId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

const DEPR_JOURNAL_CODE = 'DEPR'

export const depreciationPostedRule: PostingRule = {
  code: 'depreciation.posted',
  description: 'Depreciation step posted → Dr Depreciation Expense, Cr Accumulated Depreciation',
  events: ['acc_depreciation_steps:updated', 'depreciation:posted'],
  priority: 100,

  matches: (payload: DepreciationStepPayload, ctx) => {
    if (ctx.event === 'depreciation:posted') return true
    return payload?.state === 'posted'
  },

  build: async (step: DepreciationStepPayload): Promise<JournalEntrySpec[]> => {
    if (!step?.id) return []
    const amount = Number(step.depreciationAmount || 0)
    if (amount <= 0) return []

    const lines: JournalEntrySpec['lines'] = [
      {
        accountId: step.expenseAccountId,
        accountPurpose: step.expenseAccountId ? undefined : 'depreciation_expense',
        description: `Depreciation — asset ${step.assetCode || step.assetId} period ${step.sequence}`,
        debit: amount,
        departmentId: step.departmentId,
        projectId: step.projectId,
        branchId: step.branchId,
        analyticAccountId: step.analyticAccountId,
      },
      {
        accountId: step.accumulatedAccountId,
        accountPurpose: step.accumulatedAccountId ? undefined : 'accumulated_depreciation',
        description: `Accumulated depreciation — asset ${step.assetCode || step.assetId}`,
        credit: amount,
        departmentId: step.departmentId,
        projectId: step.projectId,
        branchId: step.branchId,
        analyticAccountId: step.analyticAccountId,
      },
    ]

    return [{
      journalCode: DEPR_JOURNAL_CODE,
      entryDate: step.scheduledDate,
      narration: `Depreciation — ${step.assetCode || step.assetId} (period ${step.sequence})`,
      reference: `DEPR/${step.assetCode || step.assetId}/${step.sequence}`,
      currencyCode: step.currencyCode,
      periodId: step.periodId,
      sourceModel: 'acc_depreciation_steps',
      sourceRecordId: step.id,
      lines,
    }]
  },
}

export const depreciationReversedRule: PostingRule = {
  code: 'depreciation.reversed',
  description: 'Depreciation step reversed → mirror the original entry',
  events: ['acc_depreciation_steps:updated', 'depreciation:reversed'],
  priority: 110,

  matches: (payload: DepreciationStepPayload, ctx) => {
    if (ctx.event === 'depreciation:reversed') return true
    return payload?.state === 'reversed'
  },

  build: async (step: DepreciationStepPayload): Promise<JournalEntrySpec[]> => {
    const original = await depreciationPostedRule.build(step, { event: 'depreciation:posted', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Depreciation reversal — ${step.assetCode || step.assetId} (period ${step.sequence})`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const depreciationRules: PostingRule[] = [depreciationPostedRule, depreciationReversedRule]
