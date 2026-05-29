import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Leaves',
    code: 'hrlv_main',
    icon: 'umbrella',
    sequence: 10,
    children: [
      { name: 'My requests',  code: 'hrlv_my',       model: 'LeaveRequest',            view_type: 'kanban', icon: 'inbox',          sequence: 10 },
      { name: 'All requests', code: 'hrlv_requests', model: 'LeaveRequest',            view_type: 'list',   icon: 'list',           sequence: 20 },
      { name: 'Allocations',  code: 'hrlv_alloc',    model: 'LeaveAllocation',         view_type: 'list',   icon: 'wallet',         sequence: 30 },
      { name: 'Ledger',       code: 'hrlv_ledger',   model: 'LeaveLedgerEntry',        view_type: 'list',   icon: 'activity',       sequence: 40 },
      { name: 'Comp-off',     code: 'hrlv_comp',     model: 'CompensatoryLeaveRequest',view_type: 'kanban', icon: 'plus-square',    sequence: 50 },
      { name: 'Encashment',   code: 'hrlv_enc',      model: 'LeaveEncashment',         view_type: 'kanban', icon: 'banknote',       sequence: 60 },
    ],
  },
  {
    name: 'Calendar',
    code: 'hrlv_cal',
    icon: 'calendar',
    sequence: 20,
    children: [
      { name: 'Public holidays', code: 'hrlv_ph',     model: 'PublicHoliday',  view_type: 'list', icon: 'calendar-check', sequence: 10 },
      { name: 'Blackout periods',code: 'hrlv_blocks', model: 'LeaveBlockList', view_type: 'list', icon: 'shield-off',     sequence: 20 },
    ],
  },
  {
    name: 'Policies',
    code: 'hrlv_policy',
    icon: 'shield-check',
    sequence: 30,
    children: [
      { name: 'Leave policies',     code: 'hrlv_policies', model: 'LeavePolicy',           view_type: 'list', icon: 'book',  sequence: 10 },
      { name: 'Policy assignments', code: 'hrlv_pa',       model: 'LeavePolicyAssignment', view_type: 'list', icon: 'users', sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrlv_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Leave types', code: 'hrlv_types', model: 'LeaveType', view_type: 'list', icon: 'tag', sequence: 10 },
    ],
  },
]
