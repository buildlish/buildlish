import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface StringFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  maxLength?: number
}

export const StringField: React.FC<StringFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  maxLength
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
        type="text"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder}
        readOnly={readonly}
        maxLength={maxLength}
        disabled={readonly}
      />
    </div>
  )
}
