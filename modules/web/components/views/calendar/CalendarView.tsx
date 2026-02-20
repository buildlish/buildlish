import React, { useState, useMemo } from 'react'
import { Calendar, momentLocalizer, View } from 'react-big-calendar'
import moment from 'moment'
import { ViewProps, CalendarEvent } from '@/types/view.types'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus } from 'lucide-react'

const localizer = momentLocalizer(moment)

export const CalendarView: React.FC<ViewProps> = ({
  view,
  data = [],
  loading,
  onCreate,
  onEdit,
  onDelete,
}) => {
  const [currentView, setCurrentView] = useState<View>('month')
  const [currentDate, setCurrentDate] = useState(new Date())

  const events = useMemo<CalendarEvent[]>(() => {
    return data.map((item: any) => ({
      id: item.id,
      title: item.name || item.title || `Event #${item.id}`,
      start: new Date(item.startDate || item.date || item.createdAt),
      end: new Date(item.endDate || item.date || item.createdAt),
      allDay: item.allDay || false,
      resource: item,
      color: item.color || 'hsl(var(--primary))',
    }))
  }, [data])

  const handleSelectSlot = ({ start, end }: any) => {
    if (onCreate && view.create !== false) {
      onCreate()
    }
  }

  const handleSelectEvent = (event: CalendarEvent) => {
    if (onEdit && view.edit !== false) {
      onEdit(event.id, event.resource)
    }
  }

  const eventStyleGetter = (event: CalendarEvent) => {
    return {
      style: {
        backgroundColor: event.color || 'hsl(var(--primary))',
        borderRadius: 'var(--radius)',
        opacity: 0.9,
        color: 'white',
        border: '0px',
        display: 'block',
        fontSize: '0.8125rem',
      },
    }
  }

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-[500px] w-full" />
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{view.name}</h2>

          <div className="flex items-center gap-2">
            <Select
              value={currentView}
              onValueChange={(v) => setCurrentView(v as View)}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Month</SelectItem>
                <SelectItem value="week">Week</SelectItem>
                <SelectItem value="work_week">Work Week</SelectItem>
                <SelectItem value="day">Day</SelectItem>
                <SelectItem value="agenda">Agenda</SelectItem>
              </SelectContent>
            </Select>

            {view.create !== false && (
              <Button onClick={onCreate}>
                <Plus className="h-4 w-4" />
                Create Event
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Calendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          style={{ height: 600 }}
          view={currentView}
          onView={setCurrentView}
          date={currentDate}
          onNavigate={setCurrentDate}
          selectable={view.create !== false}
          onSelectSlot={handleSelectSlot}
          onSelectEvent={handleSelectEvent}
          eventPropGetter={eventStyleGetter}
          views={['month', 'week', 'work_week', 'day', 'agenda']}
          toolbar
          popup
          showMultiDayTimes
        />
      </CardContent>
    </Card>
  )
}
