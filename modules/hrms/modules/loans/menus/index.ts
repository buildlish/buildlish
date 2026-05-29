import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Loans',
    code: 'hrloan_main',
    icon: 'landmark',
    sequence: 10,
    children: [
      { name: 'My loans',       code: 'hrloan_my',      model: 'LoanAgreement',   view_type: 'list',   icon: 'wallet',         sequence: 10 },
      { name: 'Apply for loan', code: 'hrloan_apply',   model: 'LoanApplication', view_type: 'kanban', icon: 'file-plus',      sequence: 20 },
      { name: 'Agreements',     code: 'hrloan_agrs',    model: 'LoanAgreement',   view_type: 'list',   icon: 'file-signature', sequence: 30 },
      { name: 'Schedules',      code: 'hrloan_sched',   model: 'LoanSchedule',    view_type: 'list',   icon: 'calendar-days',  sequence: 40 },
      { name: 'Repayments',     code: 'hrloan_repay',   model: 'LoanRepayment',   view_type: 'list',   icon: 'receipt',        sequence: 50 },
    ],
  },
  {
    name: 'Advances',
    code: 'hrloan_advances',
    icon: 'hand-coins',
    sequence: 20,
    children: [
      { name: 'My advances',   code: 'hrloan_adv_my',    model: 'SalaryAdvance', view_type: 'list',   icon: 'wallet',  sequence: 10 },
      { name: 'All advances',  code: 'hrloan_adv_all',   model: 'SalaryAdvance', view_type: 'kanban', icon: 'columns', sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrloan_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Loan products', code: 'hrloan_products', model: 'LoanProduct', view_type: 'list', icon: 'book-open', sequence: 10 },
    ],
  },
]
