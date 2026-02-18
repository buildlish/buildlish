import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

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
  type = 'integer'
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
        type="number"
        value={value}
        onChange={e => onChange?.(parseFloat(e.target.value))}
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
