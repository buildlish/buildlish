import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * FX revaluation posting — books one period's FX gain/loss on open
 * foreign-currency balances when a RevaluationRun (or its child lines)
 * transitions to `posted`.
 *
 *   ── For a *gain* on a receivable: ──────────────────────────────
 *     Dr  ar_or_other_receivable    gainAmount    (foreign currency line)
 *       Cr unrealized_fx_gain         gainAmount
 *
 *   ── For a *loss* on a receivable: ──────────────────────────────
 *     Dr  unrealized_fx_loss        lossAmount
 *       Cr ar_or_other_receivable     lossAmount
 *
 *   The engine emits one line per (account × currency) so reports can
 *   pivot by exposure currency. The line's `accountId` is whatever was
 *   stored on the RevaluationLine — the run-level posting just sums.
 *
 *   We post one Journal Entry per Run; lines come from each
 *   RevaluationLine the run produced.
 */
interface RevaluationRunPayload {
  id: string
  code?: string
  periodId?: string
  asOfDate?: string
  companyId?: string
  companyCurrencyCode?: string
  state?: string
  gainLossAccountId?: string
  unrealizedGainAccountId?: string
  unrealizedLossAccountId?: string
  // Denormalised summary of impacts per account
  lineImpacts?: Array<{
    accountId: string
    accountCode?: string
    foreignCurrencyCode: string
    revaluationAmount: number | string   // signed: + gain, − loss
    partnerId?: string
    departmentId?: string
    projectId?: string
    branchId?: string
    analyticAccountId?: string
  }>
}

const FX_REV_JOURNAL_CODE = 'FXR'

export const fxRevaluationPostedRule: PostingRule = {
  code: 'fx_revaluation.posted',
  description: 'FX revaluation run posted → one JE with gain/loss legs per account × currency',
  events: ['acc_revaluation_runs:updated', 'revaluation_run:posted'],
  priority: 100,

  matches: (payload: RevaluationRunPayload, ctx) => {
    if (ctx.event === 'revaluation_run:posted') return true
    return payload?.state === 'posted'
  },

  build: async (r: RevaluationRunPayload): Promise<JournalEntrySpec[]> => {
    if (!r?.id) return []
    const impacts = Array.isArray(r.lineImpacts) ? r.lineImpacts : []
    if (impacts.length === 0) return []

    const lines: JournalEntrySpec['lines'] = []
    let totalGain = 0
    let totalLoss = 0

    for (const impact of impacts) {
      const amount = Number(impact.revaluationAmount || 0)
      if (amount === 0) continue
      const isGain = amount > 0
      const dims = {
        partnerId: impact.partnerId,
        departmentId: impact.departmentId,
        projectId: impact.projectId,
        branchId: impact.branchId,
        analyticAccountId: impact.analyticAccountId,
      }
      // Adjust the foreign-currency balance account
      lines.push({
        accountId: impact.accountId,
        description: `FX revaluation — ${impact.accountCode || impact.accountId} (${impact.foreignCurrencyCode})`,
        debit: isGain ? Math.abs(amount) : 0,
        credit: isGain ? 0 : Math.abs(amount),
        currencyCode: r.companyCurrencyCode,
        ...dims,
      })
      if (isGain) totalGain += amount
      else totalLoss += Math.abs(amount)
    }

    // Aggregate gain / loss legs against the run-level GL accounts
    if (totalGain > 0) {
      lines.push({
        accountId: r.unrealizedGainAccountId || r.gainLossAccountId,
        accountPurpose: r.unrealizedGainAccountId ? undefined : 'unrealized_fx_gain',
        description: 'Unrealized FX gain',
        credit: totalGain,
        currencyCode: r.companyCurrencyCode,
      })
    }
    if (totalLoss > 0) {
      lines.push({
        accountId: r.unrealizedLossAccountId || r.gainLossAccountId,
        accountPurpose: r.unrealizedLossAccountId ? undefined : 'unrealized_fx_loss',
        description: 'Unrealized FX loss',
        debit: totalLoss,
        currencyCode: r.companyCurrencyCode,
      })
    }

    if (lines.length === 0) return []

    return [{
      journalCode: FX_REV_JOURNAL_CODE,
      entryDate: r.asOfDate,
      narration: `FX revaluation — ${r.code || r.id}`,
      reference: r.code || r.id,
      currencyCode: r.companyCurrencyCode,
      periodId: r.periodId,
      sourceModel: 'acc_revaluation_runs',
      sourceRecordId: r.id,
      lines,
    }]
  },
}

export const fxRevaluationReversedRule: PostingRule = {
  code: 'fx_revaluation.reversed',
  description: 'FX revaluation run reversed → mirror the posting',
  events: ['acc_revaluation_runs:updated', 'revaluation_run:reversed'],
  priority: 110,

  matches: (payload: RevaluationRunPayload, ctx) => {
    if (ctx.event === 'revaluation_run:reversed') return true
    return payload?.state === 'reversed'
  },

  build: async (r: RevaluationRunPayload): Promise<JournalEntrySpec[]> => {
    const original = await fxRevaluationPostedRule.build(r, { event: 'revaluation_run:posted', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `FX revaluation reversal — ${r.code || r.id}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const fxRevaluationRules: PostingRule[] = [fxRevaluationPostedRule, fxRevaluationReversedRule]
