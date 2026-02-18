import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface TimeFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
}

export const TimeField: React.FC<TimeFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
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
        type="time"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        required={required}
        readOnly={readonly}
        disabled={readonly}
      />
    </div>
  )
}
