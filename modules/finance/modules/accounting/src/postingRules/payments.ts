import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Payment posting rules — purpose-driven.
 *
 *   ── payment:received ─────────────────────────────────────────────
 *     Dr 'bank' (or 'cash')        amount
 *       Cr 'ar' (or 'suspense')     amount
 *
 *   ── payment:sent ─────────────────────────────────────────────────
 *     Dr 'ap' (or 'suspense')      amount
 *       Cr 'bank' (or 'cash')       amount
 *
 *   ── payment:refunded ─────────────────────────────────────────────
 *   Reverse of payment:received.
 *
 * The 'bank' purpose can be narrowed per company / currency — so a
 * USD payment hits the USD operating account binding and an EUR
 * payment hits the EUR one, both via the same purpose.
 */

interface PaymentPayload {
  id: string
  name?: string
  partnerId?: string
  partnerType?: 'customer' | 'vendor'
  direction?: 'inbound' | 'outbound'
  amount?: number | string
  currencyCode?: string
  paymentDate?: string
  method?: 'cash' | 'bank' | 'card' | 'cheque' | 'wire' | 'other'
  journalCode?: string
}

function pickBankPurpose(p: PaymentPayload): string {
  if (p.method === 'cash') return 'cash'
  return 'bank'
}

export const paymentReceivedRule: PostingRule = {
  code: 'payment.received',
  description: 'Customer payment → Dr Bank, Cr A/R',
  events: ['payment:received'],
  priority: 100,

  matches: (p: PaymentPayload) => p?.direction === 'inbound' && Number(p?.amount) > 0,

  build: async (p: PaymentPayload): Promise<JournalEntrySpec[]> => {
    if (!p?.id) return []
    const amount = Number(p.amount || 0)
    if (amount <= 0) return []

    return [{
      journalCode: p.journalCode || (p.method === 'cash' ? 'CSH' : 'BNK'),
      entryDate: p.paymentDate,
      narration: `Customer payment — ${p.name || p.id}`,
      reference: p.name || p.id,
      currencyCode: p.currencyCode,
      sourceModel: 'payments',
      sourceRecordId: p.id,
      lines: [
        {
          accountPurpose: pickBankPurpose(p),
          description: 'Cash receipt',
          debit: amount,
          partnerId: p.partnerId,
        },
        {
          accountPurpose: p.partnerId ? 'ar' : 'suspense',
          description: p.partnerId ? 'Clear A/R' : 'Unallocated receipt',
          credit: amount,
          partnerId: p.partnerId,
        },
      ],
    }]
  },
}

export const paymentSentRule: PostingRule = {
  code: 'payment.sent',
  description: 'Vendor payment → Dr A/P, Cr Bank',
  events: ['payment:sent'],
  priority: 100,

  matches: (p: PaymentPayload) => p?.direction === 'outbound' && Number(p?.amount) > 0,

  build: async (p: PaymentPayload): Promise<JournalEntrySpec[]> => {
    if (!p?.id) return []
    const amount = Number(p.amount || 0)
    if (amount <= 0) return []

    return [{
      journalCode: p.journalCode || (p.method === 'cash' ? 'CSH' : 'BNK'),
      entryDate: p.paymentDate,
      narration: `Vendor payment — ${p.name || p.id}`,
      reference: p.name || p.id,
      currencyCode: p.currencyCode,
      sourceModel: 'payments',
      sourceRecordId: p.id,
      lines: [
        {
          accountPurpose: p.partnerId ? 'ap' : 'suspense',
          description: p.partnerId ? 'Clear A/P' : 'Unallocated payment',
          debit: amount,
          partnerId: p.partnerId,
        },
        {
          accountPurpose: pickBankPurpose(p),
          description: 'Cash disbursement',
          credit: amount,
          partnerId: p.partnerId,
        },
      ],
    }]
  },
}

export const paymentRefundedRule: PostingRule = {
  code: 'payment.refunded',
  description: 'Refund a customer payment — reverse of payment.received',
  events: ['payment:refunded'],
  priority: 100,

  build: async (p: PaymentPayload): Promise<JournalEntrySpec[]> => {
    const original = await paymentReceivedRule.build({ ...p, direction: 'inbound' }, { event: 'payment:received', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Refund — ${p.name || p.id}`,
      lines: spec.lines.map((l) => ({
        ...l,
        debit: l.credit || 0,
        credit: l.debit || 0,
      })),
    }))
  },
}

export const paymentRules: PostingRule[] = [paymentReceivedRule, paymentSentRule, paymentRefundedRule]
