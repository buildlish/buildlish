import React from 'react'
import { FieldLabel } from './FieldLabel'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { translate } from '@/lib/i18n'

interface SelectionFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  options: [string, string][]
  readonly?: boolean
  placeholder?: string
  help?: string
}

export const SelectionField: React.FC<SelectionFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  options,
  readonly = false,
  placeholder = 'Select an option',
  help,
}) => {
  if (readonly) {
    const displayLabel = options.find(([k]) => k === value)?.[1] || value
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {value
            ? <Badge variant="secondary">{translate(displayLabel)}</Badge>
            : <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Select
        value={value}
        onValueChange={(val) => onChange?.(val)}
        disabled={readonly}
      >
        <SelectTrigger id={name}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map(([key, optionLabel]) => (
            <SelectItem key={key} value={key}>
              {translate(optionLabel)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
