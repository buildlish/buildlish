import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Sales posting rules — purpose-driven (zero hardcoded account codes).
 *
 *   ── sale:confirmed ────────────────────────────────────────────────
 *     Dr 'ar'              total
 *       Cr 'sales_revenue'  untaxed
 *       Cr 'output_tax'     taxAmount
 *
 *   ── sale:cancelled ────────────────────────────────────────────────
 *   Reverses the above.
 *
 *   ── sale:invoiced ────────────────────────────────────────────────
 *   No-op here. Real invoicing posts under `invoice:*` rules.
 */

const SALES_JOURNAL_CODE = 'SAL'

interface SalesOrderPayload {
  id: string
  name?: string
  partnerId?: string
  currencyCode?: string
  totalAmount?: number | string
  untaxedAmount?: number | string
  taxAmount?: number | string
  state?: string
  orderDate?: string
  campaignId?: string
  salesTeamId?: string
  lines?: Array<{
    id?: string
    variantId?: string
    productCategoryId?: string
    untaxedAmount?: number | string
    taxAmount?: number | string
    projectId?: string
    departmentId?: string
    campaignId?: string
  }>
}

export const salesConfirmedRule: PostingRule = {
  code: 'sales.confirmed',
  description: 'Sale confirmed → Dr A/R, Cr Revenue, Cr Output Tax',
  events: ['ops_sales_orders:created', 'sale:confirmed'],
  priority: 100,

  matches: (payload: SalesOrderPayload, ctx) => {
    if (ctx.event === 'sale:confirmed') return true
    return payload?.state === 'confirmed'
  },

  build: async (so: SalesOrderPayload): Promise<JournalEntrySpec[]> => {
    if (!so?.id) return []
    const total = Number(so.totalAmount || 0)
    const untaxed = Number(so.untaxedAmount || 0)
    const tax = Number(so.taxAmount || 0)
    if (total <= 0) return []

    const lines: JournalEntrySpec['lines'] = []

    // Dr: Accounts Receivable (resolved per-tenant via AccountPurpose)
    lines.push({
      accountPurpose: 'ar',
      description: `A/R — ${so.name || so.id}`,
      debit: total,
      partnerId: so.partnerId,
    })

    // Cr: Revenue — one line per SO line so analytics + per-category
    // revenue overrides flow through (each line carries its category).
    if (so.lines && so.lines.length > 0) {
      for (const ln of so.lines) {
        const lineUntaxed = Number(ln.untaxedAmount || 0)
        if (lineUntaxed === 0) continue
        lines.push({
          accountPurpose: 'sales_revenue',
          description: `Revenue — line ${ln.id || ''}`,
          credit: lineUntaxed,
          partnerId: so.partnerId,
          productVariantId: ln.variantId,
          productCategoryId: ln.productCategoryId,
          projectId: ln.projectId,
          departmentId: ln.departmentId,
          campaignId: ln.campaignId || so.campaignId,
        })
      }
    } else {
      lines.push({
        accountPurpose: 'sales_revenue',
        description: 'Revenue',
        credit: untaxed,
        partnerId: so.partnerId,
        campaignId: so.campaignId,
      })
    }

    if (tax > 0) {
      lines.push({
        accountPurpose: 'output_tax',
        description: 'Output tax',
        credit: tax,
        partnerId: so.partnerId,
      })
    }

    return [{
      journalCode: SALES_JOURNAL_CODE,
      entryDate: so.orderDate,
      narration: `Sales confirmation — ${so.name || so.id}`,
      reference: so.name || so.id,
      currencyCode: so.currencyCode,
      sourceModel: 'ops_sales_orders',
      sourceRecordId: so.id,
      lines,
    }]
  },
}

export const salesCancelledRule: PostingRule = {
  code: 'sales.cancelled',
  description: 'Sale cancelled → reverse the confirmation entry',
  events: ['ops_sales_orders:updated', 'sale:cancelled'],
  priority: 110,

  matches: (payload: SalesOrderPayload, ctx) => {
    if (ctx.event === 'sale:cancelled') return true
    return payload?.state === 'cancelled'
  },

  build: async (so: SalesOrderPayload): Promise<JournalEntrySpec[]> => {
    const original = await salesConfirmedRule.build(so, { event: 'sale:confirmed', tenantId: '' })
    return original.map((spec) => ({
      ...spec,
      narration: `Cancellation reversal — ${so.name || so.id}`,
      lines: spec.lines.map((l) => ({
        ...l,
        debit: l.credit || 0,
        credit: l.debit || 0,
      })),
    }))
  },
}

export const salesRules: PostingRule[] = [salesConfirmedRule, salesCancelledRule]
