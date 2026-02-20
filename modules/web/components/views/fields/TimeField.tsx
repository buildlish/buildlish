import React from 'react'
import { Clock } from 'lucide-react'
import { Label } from '@/components/ui/label'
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
}

export const TimeField: React.FC<TimeFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false
}) => {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required && <span className="text-destructive ms-1">*</span>}
      </Label>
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
