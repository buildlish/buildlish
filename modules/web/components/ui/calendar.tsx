import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { DayPicker } from "react-day-picker"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { useLocaleStore } from "@/stores/locale"

/**
 * Dynamically load date-fns locale based on the user's locale.
 * Uses dynamic import() so only the needed locale is loaded.
 * Maps our locale codes (e.g. "ar_SA") to date-fns names (e.g. "ar-SA").
 */
function useDateFnsLocale(): Locale | undefined {
  const storeLocale = useLocaleStore((s) => s.locale)
  const [dateFnsLocale, setDateFnsLocale] = React.useState<Locale | undefined>()

  React.useEffect(() => {
    if (!storeLocale || storeLocale === 'en_US') {
      setDateFnsLocale(undefined)
      return
    }
    const key = storeLocale.replace('_', '-') // ar_SA → ar-SA
    const base = key.split('-')[0] // ar-SA → ar

    // Try exact locale first, then base language
    import(/* @vite-ignore */ `date-fns/locale/${key}`)
      .catch(() => import(/* @vite-ignore */ `date-fns/locale/${base}`))
      .then((mod) => setDateFnsLocale(mod.default || mod))
      .catch(() => setDateFnsLocale(undefined))
  }, [storeLocale])

  return dateFnsLocale
}

export type CalendarProps = React.ComponentProps<typeof DayPicker>

function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  locale: localeProp,
  dir: dirProp,
  ...props
}: CalendarProps) {
  const resolvedLocale = useDateFnsLocale()
  const storeDir = useLocaleStore((s) => s.direction)
  const dateFnsLocale = localeProp || resolvedLocale
  const dir = dirProp || storeDir

  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      locale={dateFnsLocale as any}
      dir={dir}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col sm:flex-row space-y-4 sm:space-x-4 sm:space-y-0",
        month: "space-y-4",
        month_caption: "flex justify-center pt-1 relative items-center",
        caption_label: "text-sm font-medium",
        nav: "space-x-1 flex items-center",
        button_previous: cn(
          buttonVariants({ variant: "outline" }),
          "absolute start-1 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
        ),
        button_next: cn(
          buttonVariants({ variant: "outline" }),
          "absolute end-1 h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100"
        ),
        month_grid: "w-full border-collapse space-y-1",
        weekdays: "flex",
        weekday:
          "text-muted-foreground rounded-md w-8 font-normal text-[0.8rem]",
        week: "flex w-full mt-2",
        day: "relative p-0 text-center text-sm focus-within:relative focus-within:z-20 [&:has([aria-selected])]:bg-accent [&:has([aria-selected].day-outside)]:bg-accent/50 [&:has([aria-selected])]:rounded-md",
        day_button: cn(
          buttonVariants({ variant: "ghost" }),
          "h-8 w-8 p-0 font-normal aria-selected:opacity-100"
        ),
        range_start: "day-range-start",
        range_end: "day-range-end",
        selected:
          "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
        today: "bg-accent text-accent-foreground",
        outside:
          "day-outside text-muted-foreground aria-selected:bg-accent/50 aria-selected:text-muted-foreground",
        disabled: "text-muted-foreground opacity-50",
        range_middle:
          "aria-selected:bg-accent aria-selected:text-accent-foreground",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === "left" ? (
            <ChevronLeft className="h-4 w-4" />
          ) : (
            <ChevronRight className="h-4 w-4" />
          ),
      }}
      {...props}
    />
  )
}
Calendar.displayName = "Calendar"

export { Calendar }
