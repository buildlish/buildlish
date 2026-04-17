import React from 'react'
import { format, parseISO } from 'date-fns'
import { Calendar as CalendarIcon, Clock } from 'lucide-react'
import { FieldLabel } from './FieldLabel'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { TimePicker } from '@/components/ui/time-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'

interface DateFieldProps {
  name: string
  label: string
  required?: boolean
  value?: string
  onChange?: (value: string | null) => void
  readonly?: boolean
  includeTime?: boolean
  help?: string
}

export const DateField: React.FC<DateFieldProps> = ({
  name,
  label,
  required = false,
  value,
  onChange,
  readonly = false,
  includeTime = false,
  help,
}) => {
  const dateValue = value ? parseISO(value) : undefined
  const timeValue = value && includeTime
    ? format(parseISO(value), 'HH:mm')
    : undefined

  const handleDateSelect = (date: Date | undefined) => {
    if (!date) {
      onChange?.(null)
      return
    }
    if (includeTime && timeValue) {
      const [h, m] = timeValue.split(':').map(Number)
      date.setHours(h ?? 0, m ?? 0)
      onChange?.(date.toISOString())
    } else {
      onChange?.(format(date, 'yyyy-MM-dd'))
    }
  }

  const handleTimeChange = (time: string) => {
    if (!dateValue) return
    const base = new Date(dateValue)
    const [h, m] = time.split(':').map(Number)
    base.setHours(h ?? 0, m ?? 0)
    onChange?.(base.toISOString())
  }

  if (readonly) {
    return (
      <div className="space-y-1.5">
        <FieldLabel label={label} help={help} className="text-xs font-medium text-muted-foreground" />
        <div className="text-sm py-2 min-h-[2.25rem] flex items-center">
          {dateValue
            ? format(dateValue, includeTime ? 'PPP HH:mm' : 'PPP')
            : <span className="text-muted-foreground">—</span>}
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
              !dateValue && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="me-2 h-4 w-4" />
            {dateValue
              ? format(dateValue, includeTime ? 'PPP HH:mm' : 'PPP')
              : 'Pick a date'}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={dateValue}
            onSelect={handleDateSelect}
          />
          {includeTime && (
            <div className="border-t p-3">
              <div className="flex items-center gap-2 mb-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">Time</span>
              </div>
              <TimePicker
                value={timeValue}
                onChange={handleTimeChange}
                use24Hour
              />
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  )
}
