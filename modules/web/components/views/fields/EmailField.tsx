import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'

interface EmailFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  help?: string
}

export const EmailField: React.FC<EmailFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  help,
}) => {
  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {value
            ? <a href={`mailto:${value}`} className="text-primary hover:underline">{value}</a>
            : <span className="text-muted-foreground">—</span>}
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
        type="email"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder || 'user@example.com'}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
