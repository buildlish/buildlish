import React from 'react'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/ui/password-input'

interface PasswordFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
}

export const PasswordField: React.FC<PasswordFieldProps> = ({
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
      <PasswordInput
        id={name}
        name={name}
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        placeholder={placeholder}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
