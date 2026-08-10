import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Maintenance',
    code: 'maint_main', icon: 'wrench', sequence: 10,
    children: [
      { name: 'Work orders',     code: 'mt_requests', model: 'MaintRequest',  view_type: 'list',   icon: 'clipboard-list', sequence: 10 },
      { name: 'Pipeline',        code: 'mt_kanban',   model: 'MaintRequest',  view_id: 'maintrequest.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'My queue',        code: 'mt_my',       model: 'MaintRequest',  view_type: 'list',   icon: 'user-check',     sequence: 14 },
      { name: 'Emergencies',     code: 'mt_urgent',   model: 'MaintRequest',  view_type: 'list',   icon: 'alert-triangle', sequence: 16 },
      { name: 'Schedule',        code: 'mt_sched',    model: 'MaintRequest',  view_type: 'calendar', icon: 'calendar',     sequence: 20 },
      { name: 'Meter readings',  code: 'mt_meters',   model: 'MaintMeterReading', view_type: 'list', icon: 'gauge',        sequence: 30 },
      { name: 'Parts used',      code: 'mt_parts',    model: 'MaintPartsConsumption', view_type: 'list', icon: 'package',  sequence: 40 },
    ],
  },
  {
    name: 'Equipment',
    code: 'maint_equipment', icon: 'cpu', sequence: 20,
    children: [
      { name: 'Equipment',  code: 'mt_eq',     model: 'MaintEquipment',         view_type: 'list',   icon: 'cpu',           sequence: 10 },
      { name: 'By state',   code: 'mt_eq_kb',  model: 'MaintEquipment',         view_id: 'maintequipment.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Categories', code: 'mt_cats',   model: 'MaintEquipmentCategory', view_type: 'list',   icon: 'folder-tree',   sequence: 20 },
    ],
  },
  {
    name: 'Setup',
    code: 'maint_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Plans', code: 'mt_plans', model: 'MaintPlan', view_type: 'list', icon: 'calendar-check', sequence: 10 },
      { name: 'Teams', code: 'mt_teams', model: 'MaintTeam', view_type: 'list', icon: 'users-2',        sequence: 20 },
    ],
  },
]
