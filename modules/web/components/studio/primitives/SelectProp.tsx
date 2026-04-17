import React from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

interface SelectPropProps {
  value: string
  options: string[] | Array<{ value: string; label: string }>
  onChange: (value: string) => void
  placeholder?: string
}

export function SelectProp({ value, options, onChange, placeholder }: SelectPropProps) {
  const normalizedOptions = options.map(o => typeof o === 'string' ? { value: o, label: o } : o)
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-6 text-[11px]"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {normalizedOptions.map(o => <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
