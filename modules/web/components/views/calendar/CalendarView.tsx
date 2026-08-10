import React, { useState, useMemo, useCallback } from 'react'
import { Calendar, momentLocalizer, View, Views, NavigateAction, ToolbarProps } from 'react-big-calendar'
import withDragAndDrop, {
  EventInteractionArgs,
} from 'react-big-calendar/lib/addons/dragAndDrop'
import moment from 'moment'
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css'

import { useTranslation } from '@/lib/i18n'
import type { SearchParams } from '@/lib/searchApi'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ChevronLeft, ChevronRight, Plus, Calendar as CalendarIcon } from 'lucide-react'
import { useModelSearch } from '@/hooks/useModelQuery'
import { useCreateRecord, useUpdateRecord } from '@/hooks/useModelMutations'

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

const localizer = momentLocalizer(moment)
const DnDCalendar = withDragAndDrop(Calendar)

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface CalendarViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

interface CalendarEventItem {
  id: string
  title: string
  start: Date
  end: Date
  allDay: boolean
  resource: any
  color?: string
}

// ---------------------------------------------------------------------------
// Color palette for auto-coloring by selection / category field
// ---------------------------------------------------------------------------

const PALETTE = [
  'hsl(221, 83%, 53%)', // primary blue
  'hsl(142, 76%, 36%)', // green
  'hsl(38, 92%, 50%)',  // amber
  'hsl(280, 65%, 55%)', // purple
  'hsl(350, 65%, 55%)', // rose
  'hsl(190, 75%, 45%)', // cyan
  'hsl(25, 85%, 55%)',  // orange
  'hsl(160, 60%, 40%)', // teal
]

// ---------------------------------------------------------------------------
// Custom toolbar using ShadCN components
// ---------------------------------------------------------------------------

function CustomToolbar(props: ToolbarProps<CalendarEventItem, object>) {
  const { t } = useTranslation()
  const { label, onNavigate, onView, view } = props

  const viewOptions: { value: View; label: string }[] = [
    { value: Views.MONTH, label: t('base.calendar.month') },
    { value: Views.WEEK, label: t('base.calendar.week') },
    { value: Views.DAY, label: t('base.calendar.day') },
    { value: Views.AGENDA, label: t('base.calendar.agenda') },
  ]

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
      {/* Left: navigation */}
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onNavigate('PREV' as NavigateAction)}
          aria-label={t('base.calendar.prev')}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-3"
          onClick={() => onNavigate('TODAY' as NavigateAction)}
        >
          {t('base.calendar.today')}
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => onNavigate('NEXT' as NavigateAction)}
          aria-label={t('base.calendar.next')}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Center: current date label */}
      <span className="text-sm font-semibold text-center select-none">{label}</span>

      {/* Right: view mode toggle */}
      <ToggleGroup
        type="single"
        value={view as string}
        onValueChange={(val) => {
          if (val) onView(val as View)
        }}
        size="sm"
        variant="outline"
      >
        {viewOptions.map((opt) => (
          <ToggleGroupItem key={opt.value} value={opt.value} className="h-8 px-3 text-xs">
            {opt.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

// ---------------------------------------------------------------------------
// CalendarView component
// ---------------------------------------------------------------------------

export const CalendarView: React.FC<CalendarViewProps> = ({
  definition,
  token,
  onNavigate: onNavigateProp,
  searchParams,
}) => {
  const { t } = useTranslation()

  // ---- State ----
  const [currentView, setCurrentView] = useState<View>(Views.MONTH)
  const [currentDate, setCurrentDate] = useState(new Date())

  // Quick-create dialog
  const [quickCreateOpen, setQuickCreateOpen] = useState(false)
  const [quickCreateTitle, setQuickCreateTitle] = useState('')
  const [quickCreateStart, setQuickCreateStart] = useState<Date | null>(null)
  const [quickCreateEnd, setQuickCreateEnd] = useState<Date | null>(null)

  // ---- React-query data fetching ----
  const { data: queryResult, isLoading: loading } = useModelSearch({
    model: definition.model,
    token,
    searchParams,
    limit: 500,
  })
  const records = queryResult?.data || []

  // ---- Mutations ----
  const createMutation = useCreateRecord({ model: definition.model, token })
  const updateMutation = useUpdateRecord({ model: definition.model, token })

  // ---- Resolve field mappings from definition ----

  const fields = definition.fields || {}

  const dateStartField: string = useMemo(() => {
    if (definition.dateStart) return definition.dateStart
    // Find first date or datetime field
    for (const [name, def] of Object.entries<any>(fields)) {
      if (def.type === 'date' || def.type === 'datetime' || def.type === 'timestamp' || def.type === 'timestamptz') {
        return name
      }
    }
    return 'createdAt'
  }, [definition.dateStart, fields])

  const dateEndField: string = useMemo(() => {
    if (definition.dateEnd) return definition.dateEnd
    return dateStartField
  }, [definition.dateEnd, dateStartField])

  const titleField: string = definition.titleField || 'name'
  const colorField: string | undefined = definition.colorField
  const colorMap: Record<string, string> | undefined = definition.colorMap
  const editable = definition.edit !== false

  // Build an auto color map for selection fields without explicit colorMap
  const autoColorMap: Record<string, string> = useMemo(() => {
    if (!colorField) return {}
    if (colorMap) return colorMap

    const fieldDef = fields[colorField]
    if (!fieldDef?.selection) return {}

    const map: Record<string, string> = {}
    fieldDef.selection.forEach((option: [string, string], idx: number) => {
      map[option[0]] = PALETTE[idx % PALETTE.length]
    })
    return map
  }, [colorField, colorMap, fields])

  // ---- Map records to calendar events ----

  const events: CalendarEventItem[] = useMemo(() => {
    return records.map((record) => {
      const rawStart = record[dateStartField]
      const rawEnd = record[dateEndField]
      const start = rawStart ? new Date(rawStart) : new Date(record.createdAt || record.created_at || Date.now())
      let end = rawEnd ? new Date(rawEnd) : new Date(start)

      // If start and end are the same, add 1 hour for visibility
      if (end.getTime() <= start.getTime()) {
        end = new Date(start.getTime() + 60 * 60 * 1000)
      }

      // Determine if all-day: dates without time component, or explicit allDay
      const allDay = record.allDay ??
        (fields[dateStartField]?.type === 'date' && (!definition.dateEnd || fields[dateEndField]?.type === 'date'))

      // Resolve color
      let color: string | undefined
      if (colorField && record[colorField] != null) {
        const value = String(record[colorField])
        color = autoColorMap[value] || colorMap?.[value]

        // If no map entry, hash the value to pick a palette color
        if (!color) {
          let hash = 0
          for (let i = 0; i < value.length; i++) {
            hash = ((hash << 5) - hash + value.charCodeAt(i)) | 0
          }
          color = PALETTE[Math.abs(hash) % PALETTE.length]
        }
      }

      const title = record[titleField] || record.name || record.title || `#${record.id}`

      return {
        id: record.id,
        title,
        start,
        end,
        allDay: !!allDay,
        resource: record,
        color,
      }
    })
  }, [records, dateStartField, dateEndField, titleField, colorField, autoColorMap, colorMap, fields])

  // ---- Event style getter ----

  const eventPropGetter = useCallback(
    (event: CalendarEventItem) => {
      const bg = event.color || 'hsl(221, 83%, 53%)'
      return {
        style: {
          backgroundColor: bg,
          borderRadius: '4px',
          opacity: 0.9,
          color: '#fff',
          border: 'none',
          fontSize: '0.8125rem',
          padding: '1px 6px',
          cursor: 'pointer',
        } as React.CSSProperties,
      }
    },
    [],
  )

  // ---- Interactions ----

  const handleSelectEvent = useCallback(
    (event: CalendarEventItem) => {
      onNavigateProp?.('form', event.id)
    },
    [onNavigateProp],
  )

  const handleSelectSlot = useCallback(
    (slotInfo: { start: Date; end: Date; action: string }) => {
      if (definition.create === false) return

      setQuickCreateTitle('')
      setQuickCreateStart(slotInfo.start)
      setQuickCreateEnd(slotInfo.end)
      setQuickCreateOpen(true)
    },
    [definition.create],
  )

  // ---- Drag-and-drop handlers ----

  const handleEventDrop = useCallback(
    async (args: EventInteractionArgs<CalendarEventItem>) => {
      if (!editable) return
      const { event, start, end } = args

      const payload: Record<string, any> = {
        [dateStartField]: new Date(start as Date).toISOString(),
      }
      if (dateEndField !== dateStartField) {
        payload[dateEndField] = new Date(end as Date).toISOString()
      }

      try {
        await updateMutation.mutateAsync({ id: event.id, data: payload })
      } catch {
        // mutation hook shows toast on error; refetch to revert UI
      }
    },
    [editable, dateStartField, dateEndField, updateMutation],
  )

  const handleEventResize = useCallback(
    async (args: EventInteractionArgs<CalendarEventItem>) => {
      if (!editable) return
      const { event, start, end } = args

      const payload: Record<string, any> = {
        [dateStartField]: new Date(start as Date).toISOString(),
      }
      if (dateEndField !== dateStartField) {
        payload[dateEndField] = new Date(end as Date).toISOString()
      }

      try {
        await updateMutation.mutateAsync({ id: event.id, data: payload })
      } catch {
        // mutation hook shows toast on error
      }
    },
    [editable, dateStartField, dateEndField, updateMutation],
  )

  // ---- Quick create submit ----

  const handleQuickCreate = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!quickCreateTitle.trim() || !quickCreateStart) return

      const payload: Record<string, any> = {
        [titleField]: quickCreateTitle.trim(),
        [dateStartField]: quickCreateStart.toISOString(),
      }
      if (dateEndField !== dateStartField && quickCreateEnd) {
        payload[dateEndField] = quickCreateEnd.toISOString()
      }

      try {
        await createMutation.mutateAsync(payload)
        toast.success(t('base.msg.record_created'))
        setQuickCreateOpen(false)
        setQuickCreateTitle('')
      } catch {
        // mutation hook shows toast on error
      }
    },
    [quickCreateTitle, quickCreateStart, quickCreateEnd, titleField, dateStartField, dateEndField, createMutation, t],
  )

  // ---- Loading state ----

  if (loading && records.length === 0) {
    return (
      <div className="h-full flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Skeleton className="h-8 w-8" />
            <Skeleton className="h-8 w-16" />
            <Skeleton className="h-8 w-8" />
          </div>
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-64" />
        </div>
        <Skeleton className="flex-1 min-h-[400px] w-full rounded-lg" />
      </div>
    )
  }

  // ---- Render ----

  return (
    <div className="h-full flex flex-col relative">
      <DnDCalendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        titleAccessor="title"
        allDayAccessor="allDay"
        style={{ flex: 1, minHeight: 500 }}
        view={currentView}
        onView={setCurrentView}
        date={currentDate}
        onNavigate={setCurrentDate}
        views={[Views.MONTH, Views.WEEK, Views.DAY, Views.AGENDA]}
        selectable={definition.create !== false}
        resizable={editable}
        draggableAccessor={() => editable}
        onSelectEvent={handleSelectEvent}
        onSelectSlot={handleSelectSlot}
        onEventDrop={handleEventDrop as any}
        onEventResize={handleEventResize as any}
        eventPropGetter={eventPropGetter as any}
        popup
        showMultiDayTimes
        components={{
          toolbar: CustomToolbar as any,
        }}
      />

      {/* Subtle floating empty-state banner over the calendar grid.
       *  We keep the grid interactive (date navigation, slot
       *  click-to-create) and just hint that the current view has no
       *  records — matches the Map view's overlay pattern. */}
      {!loading && events.length === 0 && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-10">
          <div className="bg-background/90 backdrop-blur-sm rounded-lg border px-4 py-2 shadow-sm">
            <p className="text-sm text-muted-foreground text-center">
              {t('base.calendar.no_events_period') || 'No events in this period — click a slot to create one'}
            </p>
          </div>
        </div>
      )}

      {/* Quick-create dialog */}
      <Dialog open={quickCreateOpen} onOpenChange={setQuickCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" />
              {t('base.calendar.quick_create')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleQuickCreate}>
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label htmlFor="cal-quick-title">
                  {fields[titleField]?.string || t('base.field.name')}
                </Label>
                <Input
                  id="cal-quick-title"
                  value={quickCreateTitle}
                  onChange={(e) => setQuickCreateTitle(e.target.value)}
                  placeholder={t('base.calendar.event_title_placeholder')}
                  autoFocus
                  required
                />
              </div>
              {quickCreateStart && (
                <div className="text-sm text-muted-foreground">
                  <span className="font-medium">{t('base.calendar.date')}:</span>{' '}
                  {moment(quickCreateStart).format('LLL')}
                  {quickCreateEnd && quickCreateEnd.getTime() !== quickCreateStart.getTime() && (
                    <>
                      {' '}&mdash;{' '}
                      {moment(quickCreateEnd).format('LLL')}
                    </>
                  )}
                </div>
              )}
            </div>
            <DialogFooter className="mt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setQuickCreateOpen(false)}
                disabled={createMutation.isPending}
              >
                {t('base.action.cancel')}
              </Button>
              <Button type="submit" disabled={createMutation.isPending || !quickCreateTitle.trim()}>
                {createMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {t('base.action.saving')}
                  </span>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    {t('base.action.create')}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
