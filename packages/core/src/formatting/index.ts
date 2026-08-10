/**
 * Server-side i18n formatting helpers.
 *
 * Why in core, not a module: every CRUD response that ships
 * money / date / number fields can shape them server-side now,
 * which means JSON-RPC / SOAP / OData consumers (no client-side
 * Intl) get the right shape without each module reinventing it.
 *
 * Locale + currency resolution priority:
 *   1. explicit `locale` / `currency` args
 *   2. TenantContext.getLocale() / getCurrency() if set
 *   3. process env defaults (DEFAULT_LOCALE / DEFAULT_CURRENCY)
 *   4. `en-US` / `USD`
 *
 * All formatters use Node's built-in Intl (no deps). We DON'T cache
 * Intl.* instances per call — V8 already memoises them internally,
 * and a tenant-mixed cache would either leak or be cleared on every
 * tenant context change.
 */
import { TenantContext } from '../database/tenant.js'

const FALLBACK_LOCALE = 'en-US'
const FALLBACK_CURRENCY = 'USD'

function effectiveLocale(locale?: string | null): string {
  if (locale) return locale
  try {
    const ctx = (TenantContext as any)?.getLocale?.()
    if (ctx) return ctx
  } catch { /* ignore */ }
  return process.env.DEFAULT_LOCALE || FALLBACK_LOCALE
}

function effectiveCurrency(currency?: string | null): string {
  if (currency) return currency
  try {
    const ctx = (TenantContext as any)?.getCurrency?.()
    if (ctx) return ctx
  } catch { /* ignore */ }
  return process.env.DEFAULT_CURRENCY || FALLBACK_CURRENCY
}

export interface MoneyOpts {
  locale?: string
  currency?: string
  /** When true, use the locale's accounting style (parens for negatives). */
  accounting?: boolean
  /** Override min/max fraction digits (defaults to currency's standard). */
  minimumFractionDigits?: number
  maximumFractionDigits?: number
}

export function formatMoney(value: number | string | null | undefined, opts: MoneyOpts = {}): string {
  if (value == null || value === '') return ''
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return ''
  const locale = effectiveLocale(opts.locale)
  const currency = effectiveCurrency(opts.currency)
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencySign: opts.accounting ? 'accounting' : 'standard',
      minimumFractionDigits: opts.minimumFractionDigits,
      maximumFractionDigits: opts.maximumFractionDigits,
    }).format(n)
  } catch {
    // Unknown locale or currency code — fall back to a sensible default
    // instead of throwing. Bad data shouldn't crash a list view.
    return `${currency} ${n.toFixed(2)}`
  }
}

export interface NumberOpts {
  locale?: string
  style?: 'decimal' | 'percent'
  minimumFractionDigits?: number
  maximumFractionDigits?: number
  /** Compact notation for dashboards: 1.2K, 3.4M. */
  notation?: 'standard' | 'compact' | 'scientific'
}

export function formatNumber(value: number | string | null | undefined, opts: NumberOpts = {}): string {
  if (value == null || value === '') return ''
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return ''
  const locale = effectiveLocale(opts.locale)
  try {
    return new Intl.NumberFormat(locale, {
      style: opts.style || 'decimal',
      notation: opts.notation || 'standard',
      minimumFractionDigits: opts.minimumFractionDigits,
      maximumFractionDigits: opts.maximumFractionDigits,
    }).format(n)
  } catch {
    return String(n)
  }
}

export interface DateOpts {
  locale?: string
  /** Override timezone (IANA: 'Asia/Riyadh'). Falls back to tenant's
   *  timezone if known, else UTC. */
  timezone?: string
  dateStyle?: 'full' | 'long' | 'medium' | 'short'
  timeStyle?: 'full' | 'long' | 'medium' | 'short'
  /** Custom Intl.DateTimeFormat options for fine control. */
  options?: Intl.DateTimeFormatOptions
}

function effectiveTimezone(tz?: string | null): string {
  if (tz) return tz
  try {
    const ctx = (TenantContext as any)?.getTimezone?.()
    if (ctx) return ctx
  } catch { /* ignore */ }
  return process.env.DEFAULT_TIMEZONE || 'UTC'
}

export function formatDate(value: Date | string | number | null | undefined, opts: DateOpts = {}): string {
  if (value == null || value === '') return ''
  const d = value instanceof Date ? value : new Date(value)
  if (!(d instanceof Date) || isNaN(d.getTime())) return ''
  const locale = effectiveLocale(opts.locale)
  const timeZone = effectiveTimezone(opts.timezone)
  try {
    const intlOpts: Intl.DateTimeFormatOptions = {
      timeZone,
      dateStyle: opts.dateStyle || 'medium',
      ...(opts.timeStyle ? { timeStyle: opts.timeStyle } : {}),
      ...(opts.options || {}),
    }
    return new Intl.DateTimeFormat(locale, intlOpts).format(d)
  } catch {
    return d.toISOString()
  }
}

export function formatRelative(value: Date | string | number, opts: { locale?: string; from?: Date | string | number } = {}): string {
  if (value == null) return ''
  const target = value instanceof Date ? value : new Date(value)
  const from = opts.from ? (opts.from instanceof Date ? opts.from : new Date(opts.from)) : new Date()
  const locale = effectiveLocale(opts.locale)
  const diffMs = target.getTime() - from.getTime()
  const absMs = Math.abs(diffMs)
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year',   365 * 24 * 3600_000],
    ['month',  30  * 24 * 3600_000],
    ['week',   7   * 24 * 3600_000],
    ['day',         24 * 3600_000],
    ['hour',             3600_000],
    ['minute',             60_000],
    ['second',               1000],
  ]
  for (const [unit, ms] of units) {
    if (absMs >= ms || unit === 'second') {
      try {
        return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(diffMs / ms), unit)
      } catch {
        return target.toISOString()
      }
    }
  }
  return ''
}

/** Bulk helper for serialisers — given a row + a list of money-typed
 *  fields, produce a sibling `*_formatted` field per entry. Doesn't
 *  mutate; returns a shallow copy. */
export function applyMoneyFormatting<T extends Record<string, any>>(
  row: T,
  fields: string[],
  opts: MoneyOpts = {},
): T & Record<string, string> {
  const out: any = { ...row }
  for (const f of fields) {
    if (out[f] != null) out[`${f}_formatted`] = formatMoney(out[f], opts)
  }
  return out
}
