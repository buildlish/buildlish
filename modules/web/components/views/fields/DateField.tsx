import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface DateFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  includeTime?: boolean
}

export const DateField: React.FC<DateFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  includeTime = false
}) => {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
      <Input
        id={name}
        name={name}
        type={includeTime ? 'datetime-local' : 'date'}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
