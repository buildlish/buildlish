import React, { useState, useMemo } from 'react'
import { Calendar, momentLocalizer, View } from 'react-big-calendar'
import moment from 'moment'
import { ViewProps, CalendarEvent } from '../types/view.types'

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
      color: item.color || '#3182ce',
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
        backgroundColor: event.color || '#3182ce',
        borderRadius: '5px',
        opacity: 0.8,
        color: 'white',
        border: '0px',
        display: 'block',
      },
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">{view.name}</h2>

          <div className="flex items-center gap-2">
            <select
              value={currentView}
              onChange={(e) => setCurrentView(e.target.value as View)}
              className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="month">Month</option>
              <option value="week">Week</option>
              <option value="work_week">Work Week</option>
              <option value="day">Day</option>
              <option value="agenda">Agenda</option>
            </select>

            {view.create !== false && (
              <button
                onClick={onCreate}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Create Event
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4">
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
      </div>
    </div>
  )
}