import React from 'react'
import { FieldLabel } from './FieldLabel'
import { Sparkles, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ComputeFieldProps {
  name: string
  label: string
  /** The current computed value. Read-only — never editable. */
  value?: unknown
  /** Optional formatter — convert the raw value into display text. */
  format?: (value: unknown) => string
  /** Optional source list — fields this compute depends on, surfaced as
   *  a tooltip hint so the user understands what triggers a recompute. */
  dependsOn?: string[]
  /** When true, the field shows a spinner instead of the value. Used
   *  while an in-flight server compute is pending. */
  computing?: boolean
  help?: string
  /** A short formula hint — shown under the value as muted text. */
  formula?: string
  className?: string
}

const defaultFormat = (v: unknown): string => {
  if (v == null) return '—'
  if (typeof v === 'number') {
    return Number.isInteger(v) ? String(v) : v.toLocaleString(undefined, { maximumFractionDigits: 4 })
  }
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (v instanceof Date) return v.toLocaleString()
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

/**
 * Computed / derived field — read-only display for values the server
 * (or a local formula) derived from other fields. Renders the value
 * with a subtle "computed" indicator so users don't try to edit it.
 *
 * Pair with the auto-CRUD `compute` directive on the model side: any
 * field marked `compute: '...'` in the schema gets rendered via this
 * component by default. The form layer just hands us the value.
 */
export const ComputeField: React.FC<ComputeFieldProps> = ({
  name,
  label,
  value,
  format,
  dependsOn,
  computing = false,
  help,
  formula,
  className,
}) => {
  const display = (format ?? defaultFormat)(value)
  const titleHint = dependsOn?.length
    ? `Recomputed when: ${dependsOn.join(', ')}`
    : undefined

  return (
    <div className={cn('space-y-1.5', className)} title={titleHint}>
      <FieldLabel htmlFor={name} label={label} required={false} help={help} />
      <div className="flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-2 text-sm">
        <Sparkles className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        {computing ? (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span className="text-xs">Computing…</span>
          </span>
        ) : (
          <span
            className={cn(
              'flex-1 truncate font-medium tabular-nums',
              value == null && 'text-muted-foreground italic font-normal',
            )}
            data-testid={`compute-${name}`}
          >
            {display}
          </span>
        )}
      </div>
      {formula && (
        <p className="text-[10px] font-mono text-muted-foreground/70 truncate" aria-label="formula">
          {formula}
        </p>
      )}
    </div>
  )
}

export default ComputeField
