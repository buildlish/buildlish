import React from 'react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

interface BooleanFieldProps {
  name: string
  label: string
  value?: boolean
  onChange?: (value: boolean) => void
  readonly?: boolean
}

export const BooleanField: React.FC<BooleanFieldProps> = ({
  name,
  label,
  value = false,
  onChange,
  readonly = false
}) => {
  return (
    <div className="flex items-center gap-3">
      <Switch
        id={name}
        checked={value}
        onCheckedChange={(checked) => onChange?.(checked)}
        disabled={readonly}
      />
      <Label htmlFor={name} className="cursor-pointer">
        {label}
      </Label>
    </div>
  )
}
