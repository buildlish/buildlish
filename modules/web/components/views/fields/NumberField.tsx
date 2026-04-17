import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'

interface NumberFieldProps {
  name: string
  label: string
  required?: boolean
  value?: number
  onChange?: (value: number) => void
  placeholder?: string
  readonly?: boolean
  min?: number
  max?: number
  step?: number
  type?: 'integer' | 'float'
  help?: string
}

export const NumberField: React.FC<NumberFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  min,
  max,
  step,
  type = 'integer',
  help,
}) => {
  if (readonly) {
    const formatted = value != null
      ? type === 'float'
        ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : value.toLocaleString()
      : null
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center tabular-nums">
          {formatted ?? <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Input
        id={name}
        name={name}
        type="number"
        value={value ?? ''}
        onChange={e => {
          const raw = e.target.value.trim()
          onChange?.(raw === '' ? null : parseFloat(raw))
        }}
        required={required}
        placeholder={placeholder}
        readOnly={readonly}
        disabled={readonly}
        min={min}
        max={max}
        step={type === 'float' ? (step || 0.01) : (step || 1)}
      />
    </div>
  )
}
