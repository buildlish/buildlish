import { format as dateFnsFormat } from 'date-fns'

export function formatCurrency(
  value: any,
  currency = 'USD',
  locale?: string
): string {
  if (value === null || value === undefined || value === '') return ''
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(value))
  } catch {
    return Number(value).toFixed(2)
  }
}

export function formatNumber(
  value: any,
  decimals = 0,
  locale?: string
): string {
  if (value === null || value === undefined || value === '') return ''
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number(value))
  } catch {
    return String(value)
  }
}

export function formatDate(value: any, fmt = 'yyyy-MM-dd'): string {
  if (!value) return ''
  try {
    const d = new Date(value)
    if (isNaN(d.getTime())) return String(value)
    return dateFnsFormat(d, fmt)
  } catch {
    return String(value)
  }
}

export function formatDatetime(value: any, fmt = 'yyyy-MM-dd HH:mm'): string {
  return formatDate(value, fmt)
}

export function formatPercent(
  value: any,
  decimals = 1,
  locale?: string
): string {
  if (value === null || value === undefined || value === '') return ''
  try {
    return new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(Number(value))
  } catch {
    return `${(Number(value) * 100).toFixed(decimals)}%`
  }
}

export function formatBoolean(value: any): string {
  if (value === null || value === undefined) return ''
  return value ? '\u2713' : '\u2014'
}

export type ColumnFormat = 'string' | 'number' | 'currency' | 'date' | 'datetime' | 'percent' | 'boolean'

export function formatField(
  value: any,
  format?: ColumnFormat,
  options?: { currency?: string; decimals?: number; dateFormat?: string; locale?: string }
): string {
  if (value === null || value === undefined) return ''

  switch (format) {
    case 'currency':
      return formatCurrency(value, options?.currency, options?.locale)
    case 'number':
      return formatNumber(value, options?.decimals, options?.locale)
    case 'date':
      return formatDate(value, options?.dateFormat)
    case 'datetime':
      return formatDatetime(value, options?.dateFormat)
    case 'percent':
      return formatPercent(value, options?.decimals, options?.locale)
    case 'boolean':
      return formatBoolean(value)
    default:
      return String(value)
  }
}
