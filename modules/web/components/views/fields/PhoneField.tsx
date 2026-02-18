import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface PhoneFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
}

export const PhoneField: React.FC<PhoneFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false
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
        type="tel"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder || '+1 (555) 123-4567'}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
