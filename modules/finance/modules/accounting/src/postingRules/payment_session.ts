import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Payment gateway (Stripe / Adyen / HyperPay / Moyasar / Tap / etc.)
 * posting — books one session when its state transitions through
 * captured / settled / refunded / disputed.
 *
 *   ── payment_session:captured (direction='inbound', method=card) ─
 *     Dr  processor_clearing       amount               (provider holds the gross)
 *     Dr  processor_fee_expense    feeAmount            (provider deducts fee)
 *       Cr ar_or_invoice            amount + feeAmount   (customer paid us)
 *
 *   When the provider's payout arrives, that's a separate Payout
 *   row that posts Dr cash / Cr processor_clearing (already covered
 *   by the bank reconciliation flow).
 *
 *   ── payment_session:refunded (full or partial) ─────────────────
 *   Mirror, plus the refund fee where applicable.
 *
 *   ── payment_session:chargeback_lost ────────────────────────────
 *     Dr  chargeback_loss          amount
 *     Dr  chargeback_fee_expense   chargebackFee
 *       Cr processor_clearing       amount + chargebackFee
 */
interface PaymentSessionPayload {
  id: string
  code?: string
  direction?: string
  sessionKind?: string
  processorAccountId?: string
  providerCode?: string
  currencyCode?: string
  amount?: number | string
  feeAmount?: number | string
  netSettlementAmount?: number | string
  method?: string
  state?: string
  capturedAt?: string
  settledAt?: string
  partnerId?: string
  invoiceId?: string
  // Denorms via ProcessorAccount include
  clearingAccountId?: string
  feeExpenseAccountId?: string
  refundClearingAccountId?: string
  chargebackAccountId?: string
  journalId?: string
  departmentId?: string
  branchId?: string
  analyticAccountId?: string
}

const PAY_JOURNAL_CODE = 'PAY'

export const paymentSessionCapturedRule: PostingRule = {
  code: 'payment_session.captured',
  description: 'Payment session captured → Dr Processor clearing + Fee expense / Cr AR',
  events: ['acc_payment_sessions:updated', 'payment_session:captured'],
  priority: 100,

  matches: (payload: PaymentSessionPayload, ctx) => {
    if (ctx.event === 'payment_session:captured') return true
    return payload?.direction === 'inbound' && ['captured', 'settled'].includes(payload?.state || '')
  },

  build: async (s: PaymentSessionPayload): Promise<JournalEntrySpec[]> => {
    if (!s?.id) return []
    const gross = Number(s.amount || 0)
    const fee = Number(s.feeAmount || 0)
    if (gross <= 0) return []
    const net = Number(s.netSettlementAmount || (gross - fee))

    const dims = {
      partnerId: s.partnerId,
      departmentId: s.departmentId,
      branchId: s.branchId,
      analyticAccountId: s.analyticAccountId,
    }

    const lines: JournalEntrySpec['lines'] = [
      {
        accountId: s.clearingAccountId,
        accountPurpose: s.clearingAccountId ? undefined : 'processor_clearing',
        description: `${s.providerCode || 'Gateway'} clearing — ${s.code || s.id}`,
        debit: net, ...dims,
      },
    ]
    if (fee > 0) {
      lines.push({
        accountId: s.feeExpenseAccountId,
        accountPurpose: s.feeExpenseAccountId ? undefined : 'processor_fee_expense',
        description: `${s.providerCode || 'Gateway'} fee — ${s.code || s.id}`,
        debit: fee, ...dims,
      })
    }
    lines.push({
      accountPurpose: 'ar',
      description: `Payment received — ${s.code || s.id}`,
      credit: gross, ...dims,
    })

    return [{
      journalCode: PAY_JOURNAL_CODE,
      entryDate: s.capturedAt || s.settledAt,
      narration: `${s.providerCode || 'Gateway'} capture — ${s.code || s.id}`,
      reference: s.code || s.id,
      currencyCode: s.currencyCode,
      sourceModel: 'acc_payment_sessions',
      sourceRecordId: s.id,
      lines,
    }]
  },
}

export const paymentSessionRefundedRule: PostingRule = {
  code: 'payment_session.refunded',
  description: 'Payment session refunded → Dr AR / Cr Processor clearing (refund the original capture)',
  events: ['acc_payment_sessions:updated', 'payment_session:refunded'],
  priority: 105,

  matches: (payload: PaymentSessionPayload, ctx) => {
    if (ctx.event === 'payment_session:refunded') return true
    return ['fully_refunded', 'partially_refunded'].includes(payload?.state || '')
  },

  build: async (s: PaymentSessionPayload): Promise<JournalEntrySpec[]> => {
    const original = await paymentSessionCapturedRule.build(s, { event: 'payment_session:captured', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `${s.providerCode || 'Gateway'} refund — ${s.code || s.id}`,
      lines: spec.lines.map((l) => ({ ...l, debit: l.credit || 0, credit: l.debit || 0 })),
    }))
  },
}

export const paymentSessionChargebackRule: PostingRule = {
  code: 'payment_session.chargeback_lost',
  description: 'Chargeback lost → Dr Chargeback loss / Cr Processor clearing',
  events: ['acc_payment_sessions:updated', 'payment_session:chargeback_lost'],
  priority: 110,

  matches: (payload: PaymentSessionPayload, ctx) => {
    if (ctx.event === 'payment_session:chargeback_lost') return true
    return payload?.state === 'chargeback_lost'
  },

  build: async (s: PaymentSessionPayload): Promise<JournalEntrySpec[]> => {
    if (!s?.id) return []
    const gross = Number(s.amount || 0)
    if (gross <= 0) return []
    const fee = Number(s.feeAmount || 0)

    const dims = {
      partnerId: s.partnerId,
      departmentId: s.departmentId,
      branchId: s.branchId,
      analyticAccountId: s.analyticAccountId,
    }

    return [{
      journalCode: PAY_JOURNAL_CODE,
      entryDate: s.capturedAt,
      narration: `${s.providerCode || 'Gateway'} chargeback — ${s.code || s.id}`,
      reference: `${s.code || s.id}-CB`,
      currencyCode: s.currencyCode,
      sourceModel: 'acc_payment_sessions',
      sourceRecordId: s.id,
      lines: [
        {
          accountId: s.chargebackAccountId,
          accountPurpose: s.chargebackAccountId ? undefined : 'chargeback_loss',
          description: `Chargeback loss — ${s.code || s.id}`,
          debit: gross, ...dims,
        },
        ...(fee > 0 ? [{
          accountId: s.feeExpenseAccountId,
          accountPurpose: s.feeExpenseAccountId ? undefined : 'processor_fee_expense',
          description: `Chargeback fee — ${s.code || s.id}`,
          debit: fee, ...dims,
        }] : []),
        {
          accountId: s.clearingAccountId,
          accountPurpose: s.clearingAccountId ? undefined : 'processor_clearing',
          description: `${s.providerCode || 'Gateway'} clearing reversal — ${s.code || s.id}`,
          credit: gross + fee, ...dims,
        },
      ],
    }]
  },
}

export const paymentSessionRules: PostingRule[] = [
  paymentSessionCapturedRule,
  paymentSessionRefundedRule,
  paymentSessionChargebackRule,
]
