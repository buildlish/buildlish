import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Time',
    code: 'timesheets_main',
    icon: 'clock',
    sequence: 10,
    children: [
      { name: 'My timer',      code: 'ts_my_timer',    model: 'Timer',      view_id: 'timer.kanban',     view_type: 'kanban', icon: 'play-circle',  sequence: 5  },
      { name: 'Time entries',  code: 'ts_entries',     model: 'TimeEntry',  view_type: 'list',           icon: 'list',         sequence: 10 },
      { name: 'My week',       code: 'ts_my_week',     model: 'TimeEntry',  view_id: 'timeentry.kanban', view_type: 'kanban',  icon: 'calendar',     sequence: 15 },
      { name: 'Timesheets',    code: 'ts_timesheets',  model: 'Timesheet',  view_type: 'list',           icon: 'clipboard-list', sequence: 20 },
      { name: 'Approvals',     code: 'ts_approvals',   model: 'Timesheet',  view_id: 'timesheet.kanban', view_type: 'kanban',  icon: 'inbox',        sequence: 25 },
    ],
  },
  {
    name: 'Leave',
    code: 'timesheets_leave',
    icon: 'palmtree',
    sequence: 20,
    children: [
      { name: 'My leave',      code: 'ts_my_leave',    model: 'LeaveRequest', view_type: 'list',          icon: 'plane',     sequence: 10 },
      { name: 'Leave approvals',code: 'ts_leave_appr', model: 'LeaveRequest', view_id: 'leaverequest.kanban', view_type: 'kanban', icon: 'inbox', sequence: 20 },
      { name: 'Holidays',      code: 'ts_holidays',    model: 'Holiday',      view_type: 'list',          icon: 'party-popper', sequence: 30 },
    ],
  },
  {
    name: 'Capacity',
    code: 'timesheets_capacity',
    icon: 'gauge',
    sequence: 30,
    children: [
      { name: 'Allocations', code: 'ts_capacity', model: 'CapacityAllocation', view_type: 'list', icon: 'users-cog', sequence: 10 },
    ],
  },
  {
    name: 'Configuration',
    code: 'timesheets_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Leave types', code: 'ts_leave_types', model: 'LeaveType', view_type: 'list', icon: 'list-tree', sequence: 10 },
    ],
  },
]
