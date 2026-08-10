import * as React from "react"
import { format, subDays, startOfMonth, endOfMonth, subMonths, startOfYear } from "date-fns"
import { Calendar as CalendarIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"

export interface DateRange {
  from?: Date
  to?: Date
}

export interface DateRangePickerProps {
  value?: DateRange
  onChange?: (range: DateRange | undefined) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  dateFormat?: string
  /** Show the quick-preset rail (today, last 7 days, this month, etc.). Defaults to true. */
  presets?: boolean
  /** Number of calendar months to render side-by-side. Defaults to 2 — single-month layout on narrow screens. */
  numberOfMonths?: 1 | 2
}

/** Named preset → range. Pure functions; computed lazily at click time. */
const PRESETS: Array<{ key: string; label: string; build: (today: Date) => DateRange }> = [
  { key: "today",     label: "Today",         build: (t) => ({ from: t, to: t }) },
  { key: "yesterday", label: "Yesterday",     build: (t) => ({ from: subDays(t, 1), to: subDays(t, 1) }) },
  { key: "7d",        label: "Last 7 days",   build: (t) => ({ from: subDays(t, 6), to: t }) },
  { key: "30d",       label: "Last 30 days",  build: (t) => ({ from: subDays(t, 29), to: t }) },
  { key: "month",     label: "This month",    build: (t) => ({ from: startOfMonth(t), to: t }) },
  { key: "lastmonth", label: "Last month",    build: (t) => {
    const prev = subMonths(t, 1)
    return { from: startOfMonth(prev), to: endOfMonth(prev) }
  } },
  { key: "ytd",       label: "Year to date",  build: (t) => ({ from: startOfYear(t), to: t }) },
]

/**
 * Two-date selector with a side rail of canonical presets — the shape
 * every reporting / dashboard / filter surface in the app needs. Built
 * on the same Calendar / Popover primitives as DatePicker so themes /
 * RTL behavior carry over automatically.
 *
 * The single-date DatePicker is intentionally a separate component;
 * conflating them under one API leaks complexity into single-date
 * consumers (every caller would have to unwrap `{from, to}`).
 */
export function DateRangePicker({
  value,
  onChange,
  placeholder = "Pick a date range",
  disabled = false,
  className,
  dateFormat = "LLL d, y",
  presets = true,
  numberOfMonths = 2,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false)

  const display = React.useMemo(() => {
    if (!value?.from) return placeholder
    if (!value.to || value.from.getTime() === value.to.getTime()) {
      return format(value.from, dateFormat)
    }
    return `${format(value.from, dateFormat)} – ${format(value.to, dateFormat)}`
  }, [value, dateFormat, placeholder])

  const applyPreset = (preset: typeof PRESETS[number]) => {
    const range = preset.build(new Date())
    onChange?.(range)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full justify-start text-start font-normal",
            !value?.from && "text-muted-foreground",
            className,
          )}
        >
          <CalendarIcon className="me-2 h-4 w-4 shrink-0" />
          <span className="truncate">{display}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex flex-col sm:flex-row">
          {presets && (
            <>
              <div className="flex flex-col gap-1 p-2 min-w-[140px]">
                {PRESETS.map((p) => (
                  <Button
                    key={p.key}
                    variant="ghost"
                    size="sm"
                    className="justify-start font-normal"
                    onClick={() => applyPreset(p)}
                  >
                    {p.label}
                  </Button>
                ))}
              </div>
              <Separator orientation="vertical" className="hidden sm:block" />
            </>
          )}
          <Calendar
            mode="range"
            selected={value as any}
            onSelect={(range: any) => onChange?.(range)}
            numberOfMonths={numberOfMonths}
            initialFocus
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

export default DateRangePicker
