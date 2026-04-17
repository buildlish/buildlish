import React from 'react'
import { Input } from '@/components/ui/input'

interface DimensionInputProps {
  onChange: (value: string) => void
  placeholder?: string
  defaultValue?: string
}

export function DimensionInput({ onChange, placeholder = '0px', defaultValue }: DimensionInputProps) {
  return (
    <Input
      className="h-6 text-[11px] font-mono"
      placeholder={placeholder}
      defaultValue={defaultValue}
      onBlur={e => { if (e.target.value) onChange(e.target.value) }}
      onKeyDown={e => { if (e.key === 'Enter') onChange((e.target as HTMLInputElement).value) }}
    />
  )
}
