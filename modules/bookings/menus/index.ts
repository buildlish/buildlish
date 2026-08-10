import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Bookings',
    code: 'bookings_main', icon: 'calendar-clock', sequence: 10,
    children: [
      { name: 'All bookings',  code: 'bk_all',      model: 'BookingsBooking',    view_type: 'list',     icon: 'list',          sequence: 10 },
      { name: 'Calendar',      code: 'bk_calendar', model: 'BookingsBooking',    view_id: 'bookingsbooking.calendar', view_type: 'calendar', icon: 'calendar', sequence: 12 },
      { name: 'Pipeline',      code: 'bk_kanban',   model: 'BookingsBooking',    view_id: 'bookingsbooking.kanban', view_type: 'kanban', icon: 'columns', sequence: 14 },
      { name: 'Today',         code: 'bk_today',    model: 'BookingsBooking',    view_type: 'list',     icon: 'sun',           sequence: 16 },
      { name: 'Upcoming',      code: 'bk_upcoming', model: 'BookingsBooking',    view_type: 'list',     icon: 'clock',         sequence: 18 },
      { name: 'Participants',  code: 'bk_attendees',model: 'BookingsBookingParticipant', view_type: 'list', icon: 'users-2',   sequence: 20 },
      { name: 'Waitlist',      code: 'bk_waitlist', model: 'BookingsWaitlistEntry', view_type: 'list',  icon: 'hourglass',     sequence: 30 },
    ],
  },
  {
    name: 'Setup',
    code: 'bookings_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Services',       code: 'bk_services',  model: 'BookingsService',           view_type: 'list', icon: 'list-checks',sequence: 10 },
      { name: 'Resources',      code: 'bk_resources', model: 'BookingsResource',          view_type: 'list', icon: 'user-cog',   sequence: 20 },
      { name: 'Resource groups',code: 'bk_groups',    model: 'BookingsResourceGroup',     view_type: 'list', icon: 'group',      sequence: 30 },
      { name: 'Availability rules',code:'bk_avail',   model: 'BookingsAvailabilityRule',  view_type: 'list', icon: 'shield',     sequence: 40 },
    ],
  },
]
