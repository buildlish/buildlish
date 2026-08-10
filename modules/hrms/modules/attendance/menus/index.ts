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
      { name: 'Shifts',              code: 'hratt_shifts',   model: 'Shift',                   view_type: 'list',   icon: 'clock-3',        sequence: 10 },
      { name: 'Rosters',             code: 'hratt_rosters',  model: 'ShiftRoster',             view_type: 'list',   icon: 'calendar-days',  sequence: 20 },
      { name: 'Forecast',            code: 'hratt_forecast', model: 'ScheduleForecast',        view_type: 'kanban', icon: 'trending-up',    sequence: 30 },
      { name: 'AI schedule runs',    code: 'hratt_runs',     model: 'AutoSchedulingRun',       view_type: 'kanban', icon: 'sparkles',       sequence: 40 },
      { name: 'Shift swaps',         code: 'hratt_swaps',    model: 'ShiftSwapRequest',        view_type: 'kanban', icon: 'shuffle',        sequence: 50 },
      { name: 'Shift preferences',   code: 'hratt_prefs',    model: 'EmployeeShiftPreference', view_type: 'list',   icon: 'user-cog',       sequence: 60 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hratt_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Scheduling policies', code: 'hratt_policies', model: 'SchedulingPolicy',    view_type: 'list', icon: 'shield-check',   sequence: 10 },
      { name: 'Devices',             code: 'hratt_devices',  model: 'AttendanceDevice',    view_type: 'list', icon: 'monitor',        sequence: 20 },
    ],
  },
]
