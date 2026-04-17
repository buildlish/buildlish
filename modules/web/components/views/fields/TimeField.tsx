import React from 'react'
import { Clock } from 'lucide-react'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { TimePicker } from '@/components/ui/time-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface TimeFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string) => void
  readonly?: boolean
  help?: string
}

export const TimeField: React.FC<TimeFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  help,
}) => {
  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {value || <span className="text-muted-foreground">—</span>}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      <FieldLabel htmlFor={name} label={label} required={required} help={help} />
      <Popover>
        <PopoverTrigger asChild>
          <Button
            id={name}
            variant="outline"
            disabled={readonly}
            className={cn(
              "w-full justify-start text-start font-normal",
              !value && "text-muted-foreground"
            )}
          >
            <Clock className="me-2 h-4 w-4" />
            {value || 'Pick a time'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <TimePicker
            value={value}
            onChange={(time) => onChange?.(time)}
            use24Hour
          />
        </PopoverContent>
      </Popover>
    </div>
  )
}
