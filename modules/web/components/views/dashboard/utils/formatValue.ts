import type { WidgetValueFormat } from '@/types/view.types'

export function formatValue(value: number | string | null | undefined, format: WidgetValueFormat = 'number'): string {
  if (value === null || value === undefined) return '0'
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '0'

  switch (format) {
    case 'currency':
      return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    case 'percent':
      return `${(num * 100).toFixed(1)}%`
    case 'integer':
      return Math.round(num).toLocaleString()
    case 'number':
    default:
      return num.toLocaleString()
  }
}
