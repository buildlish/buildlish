import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Attendance',
    code: 'hratt_main',
    icon: 'clock',
    sequence: 10,
    children: [
      { name: 'Today',           code: 'hratt_today',    model: 'Attendance',         view_type: 'kanban', icon: 'sun',           sequence: 10 },
      { name: 'Sessions',        code: 'hratt_sessions', model: 'Attendance',         view_type: 'list',   icon: 'list',          sequence: 20 },
      { name: 'Check-in events', code: 'hratt_ci',       model: 'EmployeeCheckin',    view_type: 'list',   icon: 'log-in',        sequence: 30 },
      { name: 'Requests',        code: 'hratt_req',      model: 'AttendanceRequest',  view_type: 'kanban', icon: 'pencil',        sequence: 40 },
    ],
  },
  {
    name: 'Scheduling',
    code: 'hratt_sched',
    icon: 'calendar',
    sequence: 20,
    children: [
      { name: 'Shifts',   code: 'hratt_shifts',  model: 'Shift',       view_type: 'list', icon: 'clock-3',       sequence: 10 },
      { name: 'Rosters',  code: 'hratt_rosters', model: 'ShiftRoster', view_type: 'list', icon: 'calendar-days', sequence: 20 },
    ],
  },
]
