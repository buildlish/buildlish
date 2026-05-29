/**
 * RelTime — "2m ago" / "3 days ago" / "—" with a tooltip showing the
 * absolute ISO timestamp. SSR-safe: renders the absolute date on the
 * server, then re-renders the relative string after hydration. Avoids
 * the hydration mismatch you get when you compute `Date.now()` server-
 * side once and client-side again on tick.
 */
'use client'

import { useEffect, useState } from 'react'

const UNITS: Array<[number, Intl.RelativeTimeFormatUnit]> = [
  [60, 'second'],
  [60, 'minute'],
  [24, 'hour'],
  [7, 'day'],
  [4.34812, 'week'],
  [12, 'month'],
  [Number.POSITIVE_INFINITY, 'year'],
]

function relativeLabel(iso: string): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return '—'
  let diff = (t - Date.now()) / 1000
  const fmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })
  let unit: Intl.RelativeTimeFormatUnit = 'second'
  for (const [span, u] of UNITS) {
    if (Math.abs(diff) < span) { unit = u; break }
    diff /= span
    unit = u
  }
  return fmt.format(Math.round(diff), unit)
}

export function RelTime({ iso }: { iso?: string | null }) {
  const [label, setLabel] = useState<string | null>(null)

  useEffect(() => {
    if (!iso) return
    const tick = () => setLabel(relativeLabel(iso))
    tick()
    const id = setInterval(tick, 30_000)
    return () => clearInterval(id)
  }, [iso])

  if (!iso) return <span className="text-foreground/40">—</span>

  const absolute = new Date(iso).toISOString()
  return (
    <time dateTime={absolute} title={absolute} suppressHydrationWarning>
      {label ?? new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  )
}
