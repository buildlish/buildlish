import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Lease accounting (IFRS 16 / ASC 842) — books one period of a lease
 * schedule when its state transitions to `posted`.
 *
 *   ── lease_schedule:posted (lessee, single model) ───────────────
 *   Three legs combined into one entry:
 *     Dr  interest_expense           interestExpense
 *     Dr  rou_depreciation_expense   rouDepreciation
 *       Cr lease_liability            principalPayment
 *       Cr accumulated_rou_depr       rouDepreciation
 *     (No cash leg here — the actual cash hits a separate
 *      LeasePayment which posts via the payments rule.)
 *
 *   ── lease_schedule:reversed ────────────────────────────────────
 *   Mirror of the original.
 */
interface LeaseSchedulePayload {
  id: string
  leaseId: string
  sequence: number
  scheduledDate?: string
  periodId?: string
  currencyCode?: string
  interestExpense?: number | string
  principalPayment?: number | string
  rouDepreciation?: number | string
  state?: string
  postedAt?: string
  // Denorms set by the engine via includes
  leaseCode?: string
  leaseClassification?: string
  partyRole?: string
  rouAssetAccountId?: string
  leaseLiabilityAccountId?: string
  interestExpenseAccountId?: string
  depreciationExpenseAccountId?: string
  departmentId?: string
  projectId?: string
  branchId?: string
  analyticAccountId?: string
}

const LEASE_JOURNAL_CODE = 'LEAS'

export const leaseSchedulePostedRule: PostingRule = {
  code: 'lease.schedule_posted',
  description: 'Lease schedule posted → Dr Interest + Dr RoU depreciation / Cr Lease liability + Cr Accumulated depreciation',
  events: ['acc_lease_schedules:updated', 'lease_schedule:posted'],
  priority: 100,

  matches: (payload: LeaseSchedulePayload, ctx) => {
    if (ctx.event === 'lease_schedule:posted') return true
    return payload?.state === 'posted'
  },

  build: async (s: LeaseSchedulePayload): Promise<JournalEntrySpec[]> => {
    if (!s?.id) return []
    const interest = Number(s.interestExpense || 0)
    const principal = Number(s.principalPayment || 0)
    const rouDepr = Number(s.rouDepreciation || 0)
    if (interest <= 0 && principal <= 0 && rouDepr <= 0) return []

    const dims = {
      departmentId: s.departmentId,
      projectId: s.projectId,
      branchId: s.branchId,
      analyticAccountId: s.analyticAccountId,
    }

    const lines: JournalEntrySpec['lines'] = []

    if (interest > 0) {
      lines.push({
        accountId: s.interestExpenseAccountId,
        accountPurpose: s.interestExpenseAccountId ? undefined : 'interest_expense_lease',
        description: `Lease interest — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
        debit: interest, ...dims,
      })
    }
    if (rouDepr > 0) {
      lines.push({
        accountId: s.depreciationExpenseAccountId,
        accountPurpose: s.depreciationExpenseAccountId ? undefined : 'rou_depreciation_expense',
        description: `RoU depreciation — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
        debit: rouDepr, ...dims,
      })
    }
    if (principal > 0) {
      lines.push({
        accountId: s.leaseLiabilityAccountId,
        accountPurpose: s.leaseLiabilityAccountId ? undefined : 'lease_liability',
        description: `Lease liability — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
        credit: principal, ...dims,
      })
    }
    if (rouDepr > 0) {
      lines.push({
        accountId: s.rouAssetAccountId,
        accountPurpose: s.rouAssetAccountId ? undefined : 'accumulated_rou_depreciation',
        description: `Accumulated RoU depreciation — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
        credit: rouDepr, ...dims,
      })
    }

    if (lines.length === 0) return []

    return [{
      journalCode: LEASE_JOURNAL_CODE,
      entryDate: s.scheduledDate,
      narration: `Lease — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
      reference: `LEAS/${s.leaseCode || s.leaseId}/${s.sequence}`,
      currencyCode: s.currencyCode,
      periodId: s.periodId,
      sourceModel: 'acc_lease_schedules',
      sourceRecordId: s.id,
      lines,
    }]
  },
}

export const leaseScheduleReversedRule: PostingRule = {
  code: 'lease.schedule_reversed',
  description: 'Lease schedule reversed → mirror the posting',
  events: ['acc_lease_schedules:updated', 'lease_schedule:reversed'],
  priority: 110,

  matches: (payload: LeaseSchedulePayload, ctx) => {
    if (ctx.event === 'lease_schedule:reversed') return true
    return ['reversed', 'superseded', 'cancelled'].includes(payload?.state || '')
  },

  build: async (s: LeaseSchedulePayload): Promise<JournalEntrySpec[]> => {
    const original = await leaseSchedulePostedRule.build(s, { event: 'lease_schedule:posted', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Lease reversal — ${s.leaseCode || s.leaseId} period ${s.sequence}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const leaseRules: PostingRule[] = [leaseSchedulePostedRule, leaseScheduleReversedRule]
