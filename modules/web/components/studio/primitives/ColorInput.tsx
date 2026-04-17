import React from 'react'
import { Input } from '@/components/ui/input'

interface ColorInputProps {
  onChange: (value: string) => void
  defaultValue?: string
}

export function ColorInput({ onChange, defaultValue }: ColorInputProps) {
  return (
    <div className="flex items-center gap-1">
      <input
        type="color"
        className="w-6 h-6 rounded border border-border cursor-pointer bg-transparent"
        defaultValue={defaultValue}
        onChange={e => onChange(e.target.value)}
      />
      <Input
        className="h-6 text-[11px] font-mono flex-1"
        placeholder="#000000"
        defaultValue={defaultValue}
        onBlur={e => { if (e.target.value) onChange(e.target.value) }}
        onKeyDown={e => { if (e.key === 'Enter') onChange((e.target as HTMLInputElement).value) }}
      />
    </div>
  )
}
