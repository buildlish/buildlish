import React, { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Calendar as CalendarIcon, X, Filter } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import type { DashboardFilterDefinition } from '@/types/view.types'
import type { DateRange } from 'react-day-picker'
import { useTranslation } from '@/lib/i18n'

interface DashboardFiltersProps {
  filters: DashboardFilterDefinition[]
  values: Record<string, any>
  onChange: (field: string, value: any) => void
}

export const DashboardFilters: React.FC<DashboardFiltersProps> = ({ filters, values, onChange }) => {
  const { t } = useTranslation()
  const activeCount = Object.values(values).filter(v => v !== null && v !== undefined && v !== '').length

  return (
    <div className="rounded-lg border bg-muted/20 px-3 py-2 flex items-center gap-3 flex-wrap">
      <Filter className="h-4 w-4 text-muted-foreground" />
      {filters.map(filter => (
        <div key={filter.field} className="flex items-center gap-1.5">
          <span className="text-sm text-muted-foreground whitespace-nowrap">{t(filter.label)}:</span>
          <FilterInput filter={filter} value={values[filter.field]} onChange={onChange} t={t} />
        </div>
      ))}
      {activeCount > 0 && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 px-2 ms-auto text-muted-foreground"
          onClick={() => {
            for (const f of filters) onChange(f.field, null)
          }}
        >
          <X className="h-3.5 w-3.5 me-1" /> {t('base.filter.clear')}
          <span className="ms-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs">{activeCount}</span>
        </Button>
      )}
    </div>
  )
}

interface FilterInputProps {
  filter: DashboardFilterDefinition
  value: any
  onChange: (field: string, value: any) => void
  t: (key: string, params?: Record<string, string | number>) => string
}

const FilterInput: React.FC<FilterInputProps> = ({ filter, value, onChange, t }) => {
  switch (filter.type) {
    case 'daterange':
      return <DateRangeFilter filter={filter} value={value} onChange={onChange} t={t} />

    case 'selection':
      return (
        <Select
          value={value || ''}
          onValueChange={v => onChange(filter.field, v === '__all__' ? null : v)}
        >
          <SelectTrigger className="h-8 w-40 text-sm">
            <SelectValue placeholder={t('base.filter.all')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t('base.filter.all')}</SelectItem>
            {filter.options?.map(opt => (
              <SelectItem key={opt.value} value={opt.value}>{t(opt.label)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )

    case 'boolean':
      return (
        <Select
          value={value === true ? 'true' : value === false ? 'false' : ''}
          onValueChange={v => onChange(filter.field, v === '__all__' ? null : v === 'true')}
        >
          <SelectTrigger className="h-8 w-28 text-sm">
            <SelectValue placeholder={t('base.filter.all')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__all__">{t('base.filter.all')}</SelectItem>
            <SelectItem value="true">{t('base.filter.yes')}</SelectItem>
            <SelectItem value="false">{t('base.filter.no')}</SelectItem>
          </SelectContent>
        </Select>
      )

    default:
      return null
  }
}

const DateRangeFilter: React.FC<FilterInputProps> = ({ filter, value, onChange, t }) => {
  const [open, setOpen] = useState(false)

  // Convert string values (from/to) to Date objects for the calendar
  const selected: DateRange | undefined =
    value?.from || value?.to
      ? {
          from: value?.from ? parseISO(value.from) : undefined,
          to: value?.to ? parseISO(value.to) : undefined,
        }
      : undefined

  const handleSelect = (range: DateRange | undefined) => {
    if (!range) {
      onChange(filter.field, null)
      return
    }
    onChange(filter.field, {
      from: range.from ? format(range.from, 'yyyy-MM-dd') : undefined,
      to: range.to ? format(range.to, 'yyyy-MM-dd') : undefined,
    })
  }

  // Format the display text
  const displayText = () => {
    if (!selected?.from) return t('base.filter.select_date_range')
    if (!selected.to) return format(selected.from, 'PP')
    return `${format(selected.from, 'PP')} – ${format(selected.to, 'PP')}`
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'h-8 justify-start text-start font-normal text-sm gap-1.5',
            !selected && 'text-muted-foreground'
          )}
        >
          <CalendarIcon className="h-3.5 w-3.5" />
          {displayText()}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={selected}
          onSelect={handleSelect}
          numberOfMonths={2}
        />
      </PopoverContent>
    </Popover>
  )
}
