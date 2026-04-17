import React from 'react'
import { Switch } from '@/components/ui/switch'
import { FieldLabel } from './FieldLabel'
import { CheckCircle2, XCircle } from 'lucide-react'

interface BooleanFieldProps {
  name: string
  label: string
  value?: boolean
  onChange?: (value: boolean) => void
  readonly?: boolean
  help?: string
}

export const BooleanField: React.FC<BooleanFieldProps> = ({
  name,
  label,
  value = false,
  onChange,
  readonly = false,
  help,
}) => {
  if (readonly) {
    return (
      <div className="flex items-center gap-2 py-2 min-h-[2.25rem]">
        {value
          ? <CheckCircle2 className="h-4 w-4 text-green-600" />
          : <XCircle className="h-4 w-4 text-muted-foreground" />}
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex items-center gap-3">
      <Switch
        id={name}
        checked={value}
        onCheckedChange={(checked) => onChange?.(checked)}
        disabled={readonly}
      />
      <FieldLabel htmlFor={name} label={label} help={help} className="cursor-pointer" />
    </div>
  )
}
