import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Events',
    code: 'events_main', icon: 'ticket', sequence: 10,
    children: [
      { name: 'All events',    code: 'ev_all',       model: 'EventsEvent',        view_type: 'list',   icon: 'list',           sequence: 10 },
      { name: 'Pipeline',      code: 'ev_kanban',    model: 'EventsEvent',        view_id: 'eventsevent.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Upcoming',      code: 'ev_upcoming',  model: 'EventsEvent',        view_type: 'list',   icon: 'calendar',       sequence: 14 },
      { name: 'Registrations', code: 'ev_regs',      model: 'EventsRegistration', view_type: 'list',   icon: 'users',          sequence: 20 },
      { name: 'Check-ins',     code: 'ev_checkins',  model: 'EventsCheckIn',      view_type: 'list',   icon: 'qr-code',        sequence: 30 },
      { name: 'Agenda',        code: 'ev_sessions',  model: 'EventsSession',      view_type: 'list',   icon: 'calendar-days',  sequence: 40 },
      { name: 'Speakers',      code: 'ev_speakers',  model: 'EventsSpeaker',      view_type: 'list',   icon: 'mic',            sequence: 50 },
      { name: 'Sponsors',      code: 'ev_sponsors',  model: 'EventsSponsor',      view_type: 'list',   icon: 'handshake',      sequence: 60 },
    ],
  },
  {
    name: 'Setup',
    code: 'events_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Ticket types', code: 'ev_tickets', model: 'EventsTicketType', view_type: 'list', icon: 'tag', sequence: 10 },
    ],
  },
]
