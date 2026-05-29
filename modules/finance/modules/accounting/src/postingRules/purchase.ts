import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Purchase posting rules — purpose-driven.
 *
 *   ── purchase:received ────────────────────────────────────────────
 *     Dr 'inventory'                untaxed × qtyReceived
 *       Cr 'gr_ir'                   same
 *
 *   ── purchase:billed ──────────────────────────────────────────────
 *     Dr 'gr_ir'                    untaxed
 *     Dr 'input_tax'                taxAmount
 *       Cr 'ap'                      total
 *
 *   When (received qty × price) == (billed qty × price), GR/IR clears
 *   to zero — that's the 3-way match check.
 */

const PURCHASE_JOURNAL_CODE = 'PUR'

interface PurchaseOrderPayload {
  id: string
  name?: string
  vendorId?: string
  currencyCode?: string
  totalAmount?: number | string
  untaxedAmount?: number | string
  taxAmount?: number | string
  state?: string
  receiptStatus?: string
  billStatus?: string
  orderDate?: string
  lines?: Array<{
    id?: string
    variantId?: string
    productCategoryId?: string
    untaxedAmount?: number | string
    qtyReceived?: number | string
    projectId?: string
    departmentId?: string
  }>
}

export const purchaseReceivedRule: PostingRule = {
  code: 'purchase.received',
  description: 'Goods received → Dr Inventory, Cr GR/IR',
  events: ['ops_purchase_orders:updated', 'purchase:received'],
  priority: 100,

  matches: (payload: PurchaseOrderPayload, ctx) => {
    if (ctx.event === 'purchase:received') return true
    return payload?.receiptStatus === 'received' || payload?.receiptStatus === 'partially_received'
  },

  build: async (po: PurchaseOrderPayload): Promise<JournalEntrySpec[]> => {
    if (!po?.id) return []
    const untaxed = Number(po.untaxedAmount || 0)
    if (untaxed <= 0) return []

    const lines: JournalEntrySpec['lines'] = []

    if (po.lines && po.lines.length > 0) {
      for (const ln of po.lines) {
        const amount = Number(ln.untaxedAmount || 0)
        if (amount === 0) continue
        lines.push({
          accountPurpose: 'inventory',
          description: `Inventory — line ${ln.id || ''}`,
          debit: amount,
          partnerId: po.vendorId,
          productVariantId: ln.variantId,
          productCategoryId: ln.productCategoryId,
          projectId: ln.projectId,
          departmentId: ln.departmentId,
        })
      }
    } else {
      lines.push({
        accountPurpose: 'inventory',
        description: 'Inventory',
        debit: untaxed,
        partnerId: po.vendorId,
      })
    }

    lines.push({
      accountPurpose: 'gr_ir',
      description: `GR/IR — ${po.name || po.id}`,
      credit: untaxed,
      partnerId: po.vendorId,
    })

    return [{
      journalCode: PURCHASE_JOURNAL_CODE,
      entryDate: po.orderDate,
      narration: `Goods received — ${po.name || po.id}`,
      reference: po.name || po.id,
      currencyCode: po.currencyCode,
      sourceModel: 'ops_purchase_orders',
      sourceRecordId: po.id,
      lines,
    }]
  },
}

export const purchaseBilledRule: PostingRule = {
  code: 'purchase.billed',
  description: 'Vendor bill → Dr GR/IR + Input Tax, Cr A/P',
  events: ['ops_purchase_orders:updated', 'purchase:billed'],
  priority: 110,

  matches: (payload: PurchaseOrderPayload, ctx) => {
    if (ctx.event === 'purchase:billed') return true
    return payload?.billStatus === 'billed'
  },

  build: async (po: PurchaseOrderPayload): Promise<JournalEntrySpec[]> => {
    if (!po?.id) return []
    const total = Number(po.totalAmount || 0)
    const untaxed = Number(po.untaxedAmount || 0)
    const tax = Number(po.taxAmount || 0)
    if (total <= 0) return []

    const lines: JournalEntrySpec['lines'] = []

    lines.push({
      accountPurpose: 'gr_ir',
      description: `GR/IR clear — ${po.name || po.id}`,
      debit: untaxed,
      partnerId: po.vendorId,
    })

    if (tax > 0) {
      lines.push({
        accountPurpose: 'input_tax',
        description: 'Input tax',
        debit: tax,
        partnerId: po.vendorId,
      })
    }

    lines.push({
      accountPurpose: 'ap',
      description: `A/P — ${po.name || po.id}`,
      credit: total,
      partnerId: po.vendorId,
    })

    return [{
      journalCode: PURCHASE_JOURNAL_CODE,
      entryDate: po.orderDate,
      narration: `Vendor bill — ${po.name || po.id}`,
      reference: po.name || po.id,
      currencyCode: po.currencyCode,
      sourceModel: 'ops_purchase_orders',
      sourceRecordId: po.id,
      lines,
    }]
  },
}

export const purchaseRules: PostingRule[] = [purchaseReceivedRule, purchaseBilledRule]
