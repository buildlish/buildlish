import { TenantContext, logger } from '@buildlish/core'
import { Account } from '../models/Account.model'
import { AccountPurpose } from '../models/AccountPurpose.model'
import { Journal } from '../models/Journal.model'
import { CurrencyRate } from '../models/CurrencyRate.model'
import type { JournalLineSpec } from './types'

// In-memory caches (per process; flushed when bindings change)
const accountCache = new Map<string, string>()    // tenantId:code → id
const journalCache = new Map<string, string>()    // tenantId:code → id
const purposeCache = new Map<string, string>()    // tenantId:purpose|company|currency|partner|category → accountId

/** Context that narrows a purpose → account binding (most specific wins). */
export interface PurposeResolution {
  companyId?: string
  currencyCode?: string
  partnerId?: string
  productCategoryId?: string
  branchId?: string
  departmentId?: string
}

/**
 * Resolve a chart-of-accounts code to its uuid (lazy-loaded + cached).
 * Returns null when the code doesn't exist — callers should error early.
 */
export async function resolveAccountByCode(code: string): Promise<string | null> {
  if (!code) return null
  const tenantId = TenantContext.getTenantId()
  const cacheKey = `${tenantId}:${code}`
  const cached = accountCache.get(cacheKey)
  if (cached) return cached
  const row = await Account.findOne<{ id: string }>({ code, isActive: true })
  if (!row) {
    logger.warn(`[posting] account "${code}" not found in tenant ${tenantId}`)
    return null
  }
  accountCache.set(cacheKey, row.id)
  return row.id
}

/**
 * Resolve a journal code to its uuid (lazy-loaded + cached).
 */
export async function resolveJournalByCode(code: string): Promise<string | null> {
  if (!code) return null
  const tenantId = TenantContext.getTenantId()
  const cacheKey = `${tenantId}:${code}`
  const cached = journalCache.get(cacheKey)
  if (cached) return cached
  const row = await Journal.findOne<{ id: string }>({ code, isActive: true })
  if (!row) {
    logger.warn(`[posting] journal "${code}" not found in tenant ${tenantId}`)
    return null
  }
  journalCache.set(cacheKey, row.id)
  return row.id
}

/**
 * Resolve a symbolic purpose (`'ar'`, `'cogs'`, `'output_tax'`) to an
 * account uuid for the current tenant, narrowed by the resolution context.
 *
 * Specificity ladder (highest priority first):
 *   1. partnerId + companyId + currencyCode
 *   2. productCategoryId + companyId
 *   3. companyId + currencyCode
 *   4. companyId (no currency)
 *   5. global (no companyId, no currencyCode)
 *
 * `AccountPurpose.priority` further breaks ties at the same specificity.
 * Returns null when no binding matches — caller decides to error or
 * post to a suspense account.
 */
export async function resolveAccountByPurpose(
  purpose: string,
  ctx: PurposeResolution = {},
): Promise<string | null> {
  if (!purpose) return null
  const tenantId = TenantContext.getTenantId()
  const cacheKey = `${tenantId}:${purpose}|${ctx.companyId || ''}|${ctx.currencyCode || ''}|${ctx.partnerId || ''}|${ctx.productCategoryId || ''}`
  const cached = purposeCache.get(cacheKey)
  if (cached) return cached

  // Load every active binding for the purpose, then rank in memory by
  // specificity. Cheap because purpose tables are small (≤ a few hundred rows).
  const rows = await AccountPurpose.findAll<any>({
    where: { code: purpose, isActive: true },
    orderBy: { priority: 'desc' },
    limit: 200,
  })
  if (rows.length === 0) {
    logger.warn(`[posting] no AccountPurpose binding for "${purpose}" in tenant ${tenantId}`)
    return null
  }

  const candidates = rows.filter((r: any) => {
    if (r.partnerId && ctx.partnerId && r.partnerId !== ctx.partnerId) return false
    if (r.partnerId && !ctx.partnerId) return false
    if (r.productCategoryId && ctx.productCategoryId && r.productCategoryId !== ctx.productCategoryId) return false
    if (r.productCategoryId && !ctx.productCategoryId) return false
    if (r.companyId && ctx.companyId && r.companyId !== ctx.companyId) return false
    if (r.companyId && !ctx.companyId) return false
    if (r.currencyCode && ctx.currencyCode && r.currencyCode !== ctx.currencyCode) return false
    if (r.currencyCode && !ctx.currencyCode) return false
    return true
  })
  if (candidates.length === 0) {
    logger.warn(`[posting] no matching AccountPurpose for "${purpose}" with ctx=${JSON.stringify(ctx)}`)
    return null
  }

  const score = (r: any) =>
    (r.partnerId ? 1000 : 0) +
    (r.productCategoryId ? 500 : 0) +
    (r.companyId ? 100 : 0) +
    (r.currencyCode ? 10 : 0)

  candidates.sort((a: any, b: any) => score(b) - score(a) || (b.priority ?? 100) - (a.priority ?? 100))
  const winner = candidates[0]
  if (!winner?.accountId) return null

  purposeCache.set(cacheKey, winner.accountId)
  return winner.accountId
}

/** Drop a cache entry — call when an account/journal/purpose record changes. */
export function invalidatePostingCaches(): void {
  accountCache.clear()
  journalCache.clear()
  purposeCache.clear()
}

/**
 * Get the latest FX rate at or before `at` for the (base, quote) pair.
 * Returns 1 when base === quote. Throws when no rate is available — fail
 * loud rather than post wrong numbers.
 */
export async function getFxRate(
  base: string,
  quote: string,
  at: Date = new Date(),
): Promise<number> {
  if (!base || !quote || base === quote) return 1
  const rows = await CurrencyRate.findAll<{ rate: string | number }>({
    where: { baseCurrency: base, quoteCurrency: quote },
    orderBy: { rateDate: 'desc' },
    limit: 1,
  })
  const row = rows[0]
  if (row) {
    const rateAt = (row as any).rateDate ? new Date((row as any).rateDate) : null
    if (!rateAt || rateAt <= at) return Number(row.rate)
  }
  // Try the inverse pair
  const inverse = await CurrencyRate.findAll<{ rate: string | number }>({
    where: { baseCurrency: quote, quoteCurrency: base },
    orderBy: { rateDate: 'desc' },
    limit: 1,
  })
  const inv = inverse[0]
  if (inv) {
    const rate = Number(inv.rate)
    if (rate > 0) return 1 / rate
  }
  throw new Error(`No FX rate available for ${base} → ${quote} at ${at.toISOString()}`)
}

/**
 * Sum lines per currency and verify Σdebit == Σcredit (within rounding
 * tolerance — 0.005 in entry currency). Throws on imbalance.
 */
export function assertBalanced(lines: JournalLineSpec[], entryCurrency: string): void {
  const totals = new Map<string, { d: number; c: number }>()
  for (const line of lines) {
    const ccy = line.currencyCode || entryCurrency
    const t = totals.get(ccy) || { d: 0, c: 0 }
    t.d += Number(line.debit || 0)
    t.c += Number(line.credit || 0)
    totals.set(ccy, t)
  }
  for (const [ccy, { d, c }] of totals) {
    if (Math.abs(d - c) > 0.005) {
      throw new Error(`Unbalanced entry in ${ccy}: Σdebit=${d} Σcredit=${c}`)
    }
  }
}

/** Round to 2 dp consistently for entry currency math. */
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Round to 6 dp for company-currency conversions (preserves accuracy on FX). */
export function round6(n: number): number {
  return Math.round(n * 1_000_000) / 1_000_000
}
