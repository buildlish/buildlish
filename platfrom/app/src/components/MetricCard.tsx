import type { ReactNode } from 'react'

/**
 * MetricCard — the small KPI block used across overview pages.
 *
 * Two-line metric (value + label) with an optional hint, sparkline slot,
 * and trend pill. Border-only by default; flip `tone="ambient"` for the
 * gradient-washed hero variant.
 */
export interface MetricCardProps {
  label: string
  value: ReactNode
  hint?: string
  trend?: { delta: string; positive?: boolean }
  tone?: 'plain' | 'ambient'
  href?: string
}

export function MetricCard({ label, value, hint, trend, tone = 'plain', href }: MetricCardProps) {
  const Wrapper = (href ? 'a' : 'div') as 'a' | 'div'
  const wrapperProps = href ? { href } : {}
  const ambient = tone === 'ambient' ? 'ambient-strip' : ''
  return (
    <Wrapper
      {...wrapperProps}
      className={`block rounded-xl border border-foreground/10 p-5 transition-colors ${ambient} ${href ? 'hover:border-foreground/25' : ''}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-wider text-foreground/50">{label}</p>
        {trend && (
          <span
            className="text-[11px] font-medium px-1.5 py-0.5 rounded"
            style={{
              color: trend.positive ? 'var(--status-success)' : 'var(--status-danger)',
              background: trend.positive ? 'var(--status-success-bg)' : 'var(--status-danger-bg)',
            }}
          >
            {trend.delta}
          </span>
        )}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {hint && <p className="mt-1 text-xs text-foreground/45">{hint}</p>}
    </Wrapper>
  )
}
