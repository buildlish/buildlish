import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface ColorFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
}

export const ColorField: React.FC<ColorFieldProps> = ({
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
