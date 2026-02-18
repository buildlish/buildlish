import React from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface SlugFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
}

export const SlugField: React.FC<SlugFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false
}) => {
  const handleChange = (raw: string) => {
    const slug = raw
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    onChange?.(slug)
  }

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
        onChange={e => handleChange(e.target.value)}
        required={required}
        placeholder={placeholder || 'url-friendly-slug'}
        readOnly={readonly}
        disabled={readonly}
        className="font-mono"
      />
    </div>
  )
}
