import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Compensation',
    code: 'hrcomp_main',
    icon: 'banknote',
    sequence: 10,
    children: [
      { name: 'My pay history', code: 'hrcomp_my_pay',    model: 'SalaryRevision', view_type: 'list', icon: 'history',  sequence: 10 },
      { name: 'Salary revisions', code: 'hrcomp_revisions', model: 'SalaryRevision', view_type: 'list', icon: 'list',     sequence: 20 },
      { name: 'Bonuses',         code: 'hrcomp_bonuses',   model: 'Bonus',          view_type: 'list', icon: 'gift',     sequence: 30 },
      { name: 'Equity grants',   code: 'hrcomp_equity',    model: 'EquityGrant',    view_type: 'list', icon: 'pie-chart', sequence: 40 },
    ],
  },
  {
    name: 'Planning',
    code: 'hrcomp_plan',
    icon: 'sliders',
    sequence: 20,
    children: [
      { name: 'Increment cycles', code: 'hrcomp_cycles',     model: 'IncrementCycle',    view_type: 'list',   icon: 'calendar-range', sequence: 10 },
      { name: 'Proposals',        code: 'hrcomp_proposals',  model: 'IncrementProposal', view_type: 'list',   icon: 'clipboard-list', sequence: 20 },
      { name: 'Team proposals',   code: 'hrcomp_team_props', model: 'IncrementProposal', view_type: 'kanban', icon: 'users',          sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrcomp_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Pay grades',  code: 'hrcomp_grades', model: 'PayGrade',   view_type: 'list', icon: 'bar-chart', sequence: 10 },
      { name: 'Salary bands', code: 'hrcomp_bands', model: 'SalaryBand', view_type: 'list', icon: 'layers',    sequence: 20 },
    ],
  },
]
