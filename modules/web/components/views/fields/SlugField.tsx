import React from 'react'
import { Input } from '@/components/ui/input'
import { FieldLabel } from './FieldLabel'

interface SlugFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  placeholder?: string
  readonly?: boolean
  help?: string
}

export const SlugField: React.FC<SlugFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  placeholder,
  readonly = false,
  help,
}) => {
  const handleChange = (raw: string) => {
    const slug = raw
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
    onChange?.(slug)
  }

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center font-mono text-muted-foreground">
          {value || <span>—</span>}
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
