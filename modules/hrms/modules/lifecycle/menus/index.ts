import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Lifecycle',
    code: 'hrlc_main',
    icon: 'git-branch',
    sequence: 10,
    children: [
      { name: 'Change events',     code: 'hrlc_events',     model: 'EmployeeChangeEvent',   view_type: 'list',   icon: 'activity',  sequence: 10 },
      { name: 'Promotions',        code: 'hrlc_promotions', model: 'EmployeePromotion',     view_type: 'kanban', icon: 'arrow-up',  sequence: 20 },
      { name: 'Transfers',         code: 'hrlc_transfers',  model: 'EmployeeTransfer',      view_type: 'kanban', icon: 'shuffle',   sequence: 30 },
      { name: 'Appointment letters',code: 'hrlc_letters',   model: 'AppointmentLetter',     view_type: 'kanban', icon: 'file-text', sequence: 40 },
      { name: 'FNF settlements',   code: 'hrlc_fnf',        model: 'FullAndFinalStatement', view_type: 'kanban', icon: 'banknote',  sequence: 50 },
    ],
  },
  {
    name: 'Grievances',
    code: 'hrlc_grievances',
    icon: 'alert-circle',
    sequence: 20,
    children: [
      { name: 'My grievances', code: 'hrlc_gr_my',  model: 'EmployeeGrievance', view_type: 'kanban', icon: 'inbox',         sequence: 10 },
      { name: 'All grievances',code: 'hrlc_gr_all', model: 'EmployeeGrievance', view_type: 'kanban', icon: 'alert-circle',  sequence: 20 },
      { name: 'Grievance types',code: 'hrlc_gr_t',  model: 'GrievanceType',     view_type: 'list',   icon: 'tag',           sequence: 30 },
    ],
  },
]
