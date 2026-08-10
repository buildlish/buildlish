import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'
import { cn } from '@/lib/utils'

interface PercentageFieldProps {
  name: string
  label: string
  required?: boolean
  /**
   * Stored value. Interpreted per `mode`:
   *  • `'fraction'` — 0.25 in storage renders as "25". Defaults here.
   *  • `'whole'`    — 25 in storage renders as "25" (no divide).
   * Most models store fractions (so 0.0825 means 8.25% tax); switch to
   * `'whole'` when the column is already in display units.
   */
  value?: number
  onChange?: (value: number) => void
  placeholder?: string
  readonly?: boolean
  help?: string
  /** Decimal places to display. Defaults to 2. */
  precision?: number
  /** Optional min / max bounds — enforced on commit. */
  min?: number
  max?: number
  mode?: 'fraction' | 'whole'
  className?: string
}

/**
 * Percentage input — wraps a numeric input with a trailing `%` and the
 * fraction/whole conversion the API contract usually demands. Stored
 * value stays numeric; the user sees and types human-readable percent.
 *
 * Why a dedicated field: writing tax rates, discount percentages, or
 * progress bars as plain Number fields kept producing "is this stored
 * as 0.0825 or 8.25?" bugs. Centralizing the conversion in one field
 * eliminates the question.
 */
export const PercentageField: React.FC<PercentageFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  help,
  precision = 2,
  min,
  max,
  mode = 'fraction',
  className,
}) => {
  // Convert stored ↔ displayed.
  const toDisplay = React.useCallback(
    (v: number | undefined): string => {
      if (v == null || Number.isNaN(v)) return ''
      const display = mode === 'fraction' ? v * 100 : v
      // toFixed strips floating-point noise but keeps the typed value
      // when the user is mid-edit.
      return Number.isInteger(display * 10 ** precision)
        ? String(display)
        : display.toFixed(precision)
    },
    [mode, precision],
  )

  const [draft, setDraft] = React.useState<string>(() => toDisplay(value))

  // Sync external value changes (record swap, undo) back into the input.
  React.useEffect(() => {
    setDraft(toDisplay(value))
  }, [value, toDisplay])

  const commit = (raw: string) => {
    if (raw.trim() === '') {
      onChange?.(undefined as unknown as number)
      return
    }
    const parsed = parseFloat(raw)
    if (Number.isNaN(parsed)) return
    let stored = mode === 'fraction' ? parsed / 100 : parsed
    if (min != null) stored = Math.max(min, stored)
    if (max != null) stored = Math.min(max, stored)
    onChange?.(stored)
    setDraft(toDisplay(stored))
  }

  return (
    <div className={cn('space-y-1.5', className)}>
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="relative">
        <Input
          id={name}
          name={name}
          type="number"
          inputMode="decimal"
          step={precision > 0 ? `0.${'0'.repeat(precision - 1)}1` : '1'}
          placeholder={placeholder}
          disabled={readonly}
          required={required}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value) }}
          className="pe-9 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
        />
        <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground select-none">
          %
        </span>
      </div>
    </div>
  )
}

export default PercentageField
