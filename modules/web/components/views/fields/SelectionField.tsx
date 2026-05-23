import React from 'react'
import { FieldLabel } from './FieldLabel'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { translate } from '@/lib/i18n'

/**
 * Widget variants supported by SelectionField:
 *   undefined / 'select' / 'dropdown'  → default: shadcn Select dropdown
 *   'radio' / 'buttons' / 'segmented'  → segmented button-group (best
 *                                        for 2–4 options like
 *                                        Individual/Company, Mon/Wkly,
 *                                        Draft/Posted/Cancelled)
 */
type SelectionWidget = 'select' | 'dropdown' | 'radio' | 'buttons' | 'segmented'

interface SelectionFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  options: [string, string][]
  readonly?: boolean
  placeholder?: string
  help?: string
  widget?: SelectionWidget
}

const isSegmented = (w?: SelectionWidget): boolean =>
  w === 'radio' || w === 'buttons' || w === 'segmented'

export const SelectionField: React.FC<SelectionFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  options,
  readonly = false,
  placeholder = 'Select an option',
  help,
  widget,
}) => {
  if (readonly) {
    const displayLabel = options.find(([k]) => k === value)?.[1] || value || ''
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {value
            ? <Badge variant="secondary">{translate(displayLabel)}</Badge>
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  // ── Segmented / button-group widget ──
  if (isSegmented(widget)) {
    return (
      <div className="space-y-1.5">
        <FieldLabel htmlFor={name} label={label} required={required} help={help} />
        <div
          role="radiogroup"
          aria-label={label}
          className="inline-flex w-full rounded-md border border-input bg-background p-0.5"
        >
          {options.map(([key, optionLabel]) => {
            const selected = value === key
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => onChange?.(key)}
                className={cn(
                  'flex-1 px-3 py-1.5 text-sm font-medium rounded-[5px] transition-colors',
                  'focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  selected
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
              >
                {translate(optionLabel)}
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  // ── Default dropdown ──
  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Select
        value={value}
        onValueChange={(val) => onChange?.(val)}
        disabled={readonly}
      >
        <SelectTrigger id={name}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, optionLabel]) => (
            <SelectItem key={key} value={key}>
              {translate(optionLabel)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
