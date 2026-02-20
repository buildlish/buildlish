import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
]

export interface MonthPickerProps {
  value?: Date
  onChange?: (date: Date) => void
  minDate?: Date
  maxDate?: Date
  className?: string
  disabled?: boolean
}

function MonthPicker({
  value,
  onChange,
  minDate,
  maxDate,
  className,
  disabled = false,
}: MonthPickerProps) {
  const [viewYear, setViewYear] = React.useState(
    () => value?.getFullYear() ?? new Date().getFullYear()
  )

  const selectedMonth = value ? value.getMonth() : -1
  const selectedYear = value?.getFullYear()

  const isDisabled = (month: number) => {
    if (disabled) return true
    const d = new Date(viewYear, month, 1)
    if (minDate && d < new Date(minDate.getFullYear(), minDate.getMonth(), 1)) return true
    if (maxDate && d > new Date(maxDate.getFullYear(), maxDate.getMonth(), 1)) return true
    return false
  }

  return (
    <div className={cn("p-3", className)}>
      <div className="flex items-center justify-between mb-3">
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setViewYear((y) => y - 1)}
          disabled={disabled}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="text-sm font-medium">{viewYear}</span>
        <Button
          variant="outline"
          size="icon"
          className="h-7 w-7"
          onClick={() => setViewYear((y) => y + 1)}
          disabled={disabled}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {MONTHS.map((name, i) => {
          const isSelected = selectedMonth === i && selectedYear === viewYear
          return (
            <Button
              key={i}
              variant={isSelected ? "default" : "ghost"}
              size="sm"
              disabled={isDisabled(i)}
              className={cn("h-8 text-xs")}
              onClick={() => onChange?.(new Date(viewYear, i, 1))}
            >
              {name}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
MonthPicker.displayName = "MonthPicker"

export { MonthPicker }
