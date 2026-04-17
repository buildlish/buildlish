import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'

interface ColorFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  help?: string
}

export const ColorField: React.FC<ColorFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
}) => {
  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center gap-2">
          {value
            ? <>
                <div className="h-5 w-5 rounded border" style={{ backgroundColor: value }} />
                <span className="font-mono text-muted-foreground">{value}</span>
              </>
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <div className="flex items-center gap-3">
        <div
          className="h-9 w-9 rounded-md border shrink-0"
          style={{ backgroundColor: value || '#000000' }}
        />
        <Input
          id={name}
          name={name}
          type="color"
          value={value || '#000000'}
          onChange={e => onChange?.(e.target.value)}
          required={required}
          disabled={readonly}
          className="h-9 w-14 p-1 cursor-pointer"
        />
        <Input
          type="text"
          value={value || ''}
          onChange={e => onChange?.(e.target.value)}
          placeholder="#000000"
          disabled={readonly}
          maxLength={7}
          className="flex-1 font-mono"
        />
      </div>
    </div>
  )
}
