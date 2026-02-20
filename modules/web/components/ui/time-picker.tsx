import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"

export interface TimePickerProps {
  value?: string // "HH:mm" format
  onChange?: (time: string) => void
  use24Hour?: boolean
  minuteStep?: number
  className?: string
  disabled?: boolean
}

function TimePicker({
  value,
  onChange,
  use24Hour = false,
  minuteStep = 5,
  className,
  disabled = false,
}: TimePickerProps) {
  const parsed = React.useMemo(() => {
    if (!value) return { hour: 12, minute: 0, period: "AM" as const }
    const parts = value.split(":").map(Number)
    const h = parts[0] ?? 0
    const m = parts[1] ?? 0
    if (use24Hour) return { hour: h, minute: m, period: "AM" as const }
    const period = h >= 12 ? "PM" as const : "AM" as const
    const hour12 = h === 0 ? 12 : h > 12 ? h - 12 : h
    return { hour: hour12, minute: m, period }
  }, [value, use24Hour])

  const hours = use24Hour
    ? Array.from({ length: 24 }, (_, i) => i)
    : Array.from({ length: 12 }, (_, i) => i + 1)

  const minutes = Array.from(
    { length: Math.floor(60 / minuteStep) },
    (_, i) => i * minuteStep
  )

  const emitChange = React.useCallback(
    (hour: number, minute: number, period: "AM" | "PM") => {
      let h = hour
      if (!use24Hour) {
        if (period === "AM" && h === 12) h = 0
        else if (period === "PM" && h !== 12) h += 12
      }
      const time = `${String(h).padStart(2, "0")}:${String(minute).padStart(2, "0")}`
      onChange?.(time)
    },
    [use24Hour, onChange]
  )

  return (
    <div className={cn("flex gap-0 rounded-md border bg-popover", className)}>
      <ScrollArea className="h-48 w-16">
        <div className="flex flex-col p-1">
          {hours.map((h) => (
            <Button
              key={h}
              variant="ghost"
              size="sm"
              disabled={disabled}
              className={cn(
                "h-7 w-full justify-center text-xs",
                parsed.hour === h && "bg-accent text-accent-foreground font-medium"
              )}
              onClick={() => emitChange(h, parsed.minute, parsed.period)}
            >
              {String(h).padStart(2, "0")}
            </Button>
          ))}
        </div>
      </ScrollArea>
      <div className="w-px bg-border" />
      <ScrollArea className="h-48 w-16">
        <div className="flex flex-col p-1">
          {minutes.map((m) => (
            <Button
              key={m}
              variant="ghost"
              size="sm"
              disabled={disabled}
              className={cn(
                "h-7 w-full justify-center text-xs",
                parsed.minute === m && "bg-accent text-accent-foreground font-medium"
              )}
              onClick={() => emitChange(parsed.hour, m, parsed.period)}
            >
              {String(m).padStart(2, "0")}
            </Button>
          ))}
        </div>
      </ScrollArea>
      {!use24Hour && (
        <>
          <div className="w-px bg-border" />
          <div className="flex flex-col gap-1 p-1">
            {(["AM", "PM"] as const).map((p) => (
              <Button
                key={p}
                variant="ghost"
                size="sm"
                disabled={disabled}
                className={cn(
                  "h-7 w-14 justify-center text-xs",
                  parsed.period === p && "bg-accent text-accent-foreground font-medium"
                )}
                onClick={() => emitChange(parsed.hour, parsed.minute, p)}
              >
                {p}
              </Button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
TimePicker.displayName = "TimePicker"

export { TimePicker }
