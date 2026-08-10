import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Contractors',
    code: 'hrctr_main',
    icon: 'user-check',
    sequence: 10,
    children: [
      { name: 'Contractors',   code: 'hrctr_all',   model: 'Contractor',           view_type: 'kanban', icon: 'users',         sequence: 10 },
      { name: 'High risk',     code: 'hrctr_risk',  model: 'Contractor',           view_type: 'list',   icon: 'alert-triangle',sequence: 20 },
      { name: 'Assignments',   code: 'hrctr_sows',  model: 'ContractorAssignment', view_type: 'kanban', icon: 'briefcase',     sequence: 30 },
      { name: 'Timesheets',    code: 'hrctr_ts',    model: 'ContractorTimesheet',  view_type: 'list',   icon: 'clock',         sequence: 40 },
      { name: 'Invoices',      code: 'hrctr_inv',   model: 'ContractorInvoice',    view_type: 'kanban', icon: 'receipt',       sequence: 50 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrctr_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Agencies', code: 'hrctr_ag', model: 'ContractorAgency', view_type: 'list', icon: 'building', sequence: 10 },
    ],
  },
]
