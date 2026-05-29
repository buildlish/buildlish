import type { PostingRule, JournalEntrySpec } from '../types'

/**
 * Inventory ↔ Accounting handoff — purpose-driven.
 *
 *   ── stock:delivered (to customer) ───────────────────────────────
 *     Dr 'cogs'          totalCost
 *       Cr 'inventory'    totalCost
 *
 *   ── stock:adjusted (cycle count delta) ──────────────────────────
 *     positive delta → Dr 'inventory'      / Cr 'inventory_loss'
 *     negative delta → Dr 'inventory_loss' / Cr 'inventory'
 *
 *   ── stock:scrapped ──────────────────────────────────────────────
 *     Dr 'inventory_loss'   totalCost
 *       Cr 'inventory'       totalCost
 */

const STOCK_JOURNAL_CODE = 'STK'

interface StockMovePayload {
  id: string
  reference?: string
  variantId?: string
  productCategoryId?: string
  moveType?: string
  state?: string
  totalCost?: number | string
  unitCost?: number | string
  qty?: number | string
  currencyCode?: string
  doneAt?: string
  sourceModel?: string
  sourceRecordId?: string
  destinationLocationUsage?: string
  sourceLocationUsage?: string
}

function postedRef(m: StockMovePayload): string {
  return m.reference || m.id
}

export const cogsOnDeliveryRule: PostingRule = {
  code: 'inventory.cogs.delivery',
  description: 'Stock delivered to customer → Dr COGS, Cr Inventory',
  events: ['ops_stock_moves:updated', 'stock:delivered'],
  priority: 100,

  matches: (m: StockMovePayload, ctx) => {
    if (ctx.event === 'stock:delivered') return true
    if (m?.state !== 'done') return false
    if (m?.moveType !== 'delivery') return false
    if (m?.destinationLocationUsage !== 'customer') return false
    return Number(m?.totalCost) > 0
  },

  build: async (m: StockMovePayload): Promise<JournalEntrySpec[]> => {
    if (!m?.id) return []
    const amount = Number(m.totalCost || 0)
    if (amount <= 0) return []

    return [{
      journalCode: STOCK_JOURNAL_CODE,
      entryDate: m.doneAt,
      narration: `COGS — ${postedRef(m)}`,
      reference: postedRef(m),
      currencyCode: m.currencyCode,
      sourceModel: 'ops_stock_moves',
      sourceRecordId: m.id,
      lines: [
        {
          accountPurpose: 'cogs',
          description: `COGS — ${postedRef(m)}`,
          debit: amount,
          productVariantId: m.variantId,
          productCategoryId: m.productCategoryId,
        },
        {
          accountPurpose: 'inventory',
          description: `Inventory issue`,
          credit: amount,
          productVariantId: m.variantId,
          productCategoryId: m.productCategoryId,
        },
      ],
    }]
  },
}

export const inventoryAdjustmentRule: PostingRule = {
  code: 'inventory.adjustment',
  description: 'Inventory cycle-count adjustment',
  events: ['ops_stock_moves:updated', 'stock:adjusted'],
  priority: 100,

  matches: (m: StockMovePayload, ctx) => {
    if (ctx.event === 'stock:adjusted') return true
    return m?.state === 'done' && m?.moveType === 'adjustment'
  },

  build: async (m: StockMovePayload): Promise<JournalEntrySpec[]> => {
    if (!m?.id) return []
    const amount = Number(m.totalCost || 0)
    if (amount === 0) return []
    const qty = Number(m.qty || 0)
    const positive = qty > 0

    return [{
      journalCode: STOCK_JOURNAL_CODE,
      entryDate: m.doneAt,
      narration: `Inventory adjustment — ${postedRef(m)}`,
      reference: postedRef(m),
      currencyCode: m.currencyCode,
      sourceModel: 'ops_stock_moves',
      sourceRecordId: m.id,
      lines: [
        {
          accountPurpose: positive ? 'inventory' : 'inventory_loss',
          description: positive ? 'Inventory gain' : 'Inventory loss',
          debit: Math.abs(amount),
          productVariantId: m.variantId,
          productCategoryId: m.productCategoryId,
        },
        {
          accountPurpose: positive ? 'inventory_loss' : 'inventory',
          description: positive ? 'Adjustment offset' : 'Inventory reduction',
          credit: Math.abs(amount),
          productVariantId: m.variantId,
          productCategoryId: m.productCategoryId,
        },
      ],
    }]
  },
}

export const inventoryScrapRule: PostingRule = {
  code: 'inventory.scrap',
  description: 'Scrapped stock → Dr Inventory Loss, Cr Inventory',
  events: ['ops_stock_moves:updated', 'stock:scrapped'],
  priority: 100,

  matches: (m: StockMovePayload, ctx) => {
    if (ctx.event === 'stock:scrapped') return true
    return m?.state === 'done' && m?.moveType === 'scrap'
  },

  build: async (m: StockMovePayload): Promise<JournalEntrySpec[]> => {
    if (!m?.id) return []
    const amount = Number(m.totalCost || 0)
    if (amount <= 0) return []

    return [{
      journalCode: STOCK_JOURNAL_CODE,
      entryDate: m.doneAt,
      narration: `Scrap — ${postedRef(m)}`,
      reference: postedRef(m),
      currencyCode: m.currencyCode,
      sourceModel: 'ops_stock_moves',
      sourceRecordId: m.id,
      lines: [
        { accountPurpose: 'inventory_loss', description: 'Scrap loss', debit: amount, productVariantId: m.variantId, productCategoryId: m.productCategoryId },
        { accountPurpose: 'inventory',      description: 'Inventory write-off', credit: amount, productVariantId: m.variantId, productCategoryId: m.productCategoryId },
      ],
    }]
  },
}

export const inventoryRules: PostingRule[] = [
  cogsOnDeliveryRule,
  inventoryAdjustmentRule,
  inventoryScrapRule,
]
