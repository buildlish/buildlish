import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Collections',
    code: 'collections_main', icon: 'wallet', sequence: 10,
    children: [
      { name: 'All cases',     code: 'cl_cases',  model: 'ColCase',         view_type: 'list',   icon: 'list',          sequence: 10 },
      { name: 'Pipeline',      code: 'cl_kanban', model: 'ColCase',         view_id: 'colcase.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'My queue',      code: 'cl_my',    model: 'ColCase',         view_type: 'list',   icon: 'user-check',    sequence: 14 },
      { name: 'Due today',     code: 'cl_today', model: 'ColCase',         view_type: 'list',   icon: 'sun',           sequence: 16 },
      { name: 'High risk',     code: 'cl_high',  model: 'ColCase',         view_type: 'list',   icon: 'alert-triangle',sequence: 18 },
      { name: 'Actions log',   code: 'cl_act',   model: 'ColAction',       view_type: 'list',   icon: 'list-checks',   sequence: 30 },
    ],
  },
  {
    name: 'Plans',
    code: 'collections_plans', icon: 'calendar-clock', sequence: 20,
    children: [
      { name: 'Payment plans',  code: 'cl_plans',  model: 'ColPaymentPlan',             view_type: 'list', icon: 'calendar-clock', sequence: 10 },
      { name: 'Installments',   code: 'cl_inst',   model: 'ColPaymentPlanInstallment',  view_type: 'list', icon: 'credit-card',    sequence: 20 },
      { name: 'Promises to pay',code: 'cl_ptp',    model: 'ColPromiseToPay',            view_type: 'list', icon: 'handshake',      sequence: 30 },
      { name: 'Write-offs',     code: 'cl_wo',     model: 'ColWriteOff',                view_type: 'list', icon: 'trash-2',        sequence: 40 },
    ],
  },
  {
    name: 'Setup',
    code: 'collections_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Dunning policies', code: 'cl_pol', model: 'ColDunningPolicy', view_type: 'list', icon: 'shield', sequence: 10 },
    ],
  },
]
