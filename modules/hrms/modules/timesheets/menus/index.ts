import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Timesheets',
    code: 'hrts_main',
    icon: 'clock',
    sequence: 10,
    children: [
      { name: 'My timesheet',      code: 'hrts_mine',    model: 'Timesheet',      view_type: 'kanban', icon: 'user',         sequence: 10 },
      { name: 'All timesheets',    code: 'hrts_all',     model: 'Timesheet',      view_type: 'list',   icon: 'list',         sequence: 20 },
      { name: 'To approve',        code: 'hrts_appr',    model: 'Timesheet',      view_type: 'list',   icon: 'check-square', sequence: 30 },
      { name: 'AI-flagged sheets', code: 'hrts_flagged', model: 'Timesheet',      view_type: 'list',   icon: 'alert-triangle', sequence: 40 },
      { name: 'Entries',           code: 'hrts_entries', model: 'TimesheetEntry', view_type: 'list',   icon: 'edit',         sequence: 50 },
    ],
  },
  {
    name: 'Projects',
    code: 'hrts_proj',
    icon: 'folder',
    sequence: 20,
    children: [
      { name: 'Projects', code: 'hrts_projs', model: 'TimesheetProject', view_type: 'kanban', icon: 'briefcase',   sequence: 10 },
      { name: 'Tasks',    code: 'hrts_tasks', model: 'TimesheetTask',    view_type: 'kanban', icon: 'check-square',sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrts_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Policies', code: 'hrts_pol', model: 'TimesheetPolicy', view_type: 'list', icon: 'shield-check', sequence: 10 },
    ],
  },
]
