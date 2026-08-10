/**
 * Window math for time-based quotas.
 *
 * All windows align to the nearest period boundary in UTC — easier
 * to reason about and audit than tenant-local timezones. Tenants
 * that need a fiscal-month rollover should use a custom resource
 * key + bespoke reset logic rather than overloading this.
 */
import type { QuotaPeriod } from './types.js'

export function windowFor(period: QuotaPeriod, now: Date = new Date()): { start: Date | null; end: Date | null } {
  if (period === 'none') return { start: null, end: null }
  const d = new Date(now)
  const start = new Date(d)
  const end = new Date(d)
  switch (period) {
    case 'minute':
      start.setUTCSeconds(0, 0)
      end.setUTCSeconds(0, 0)
      end.setUTCMinutes(end.getUTCMinutes() + 1)
      break
    case 'hour':
      start.setUTCMinutes(0, 0, 0)
      end.setUTCMinutes(0, 0, 0)
      end.setUTCHours(end.getUTCHours() + 1)
      break
    case 'day':
      start.setUTCHours(0, 0, 0, 0)
      end.setUTCHours(0, 0, 0, 0)
      end.setUTCDate(end.getUTCDate() + 1)
      break
    case 'week': {
      // ISO week: Monday start.
      const day = (d.getUTCDay() + 6) % 7   // 0 = Mon
      start.setUTCHours(0, 0, 0, 0)
      start.setUTCDate(start.getUTCDate() - day)
      end.setTime(start.getTime())
      end.setUTCDate(end.getUTCDate() + 7)
      break
    }
    case 'month':
      start.setUTCDate(1)
      start.setUTCHours(0, 0, 0, 0)
      end.setTime(start.getTime())
      end.setUTCMonth(end.getUTCMonth() + 1)
      break
    case 'year':
      start.setUTCMonth(0, 1)
      start.setUTCHours(0, 0, 0, 0)
      end.setTime(start.getTime())
      end.setUTCFullYear(end.getUTCFullYear() + 1)
      break
  }
  return { start, end }
}

/** Seconds until `windowEnd`. Returns 0 if already past or static. */
export function secondsUntil(windowEnd: Date | null | undefined, now: Date = new Date()): number {
  if (!windowEnd) return 0
  return Math.max(0, Math.floor((windowEnd.getTime() - now.getTime()) / 1000))
}
