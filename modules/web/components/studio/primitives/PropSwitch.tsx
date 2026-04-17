import React from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

interface PropSwitchProps {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}

export function PropSwitch({ label, checked, onChange }: PropSwitchProps) {
  return (
    <div className="flex items-center justify-between">
      <Label className="text-[11px] text-muted-foreground">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} className="scale-75" />
    </div>
  )
}
