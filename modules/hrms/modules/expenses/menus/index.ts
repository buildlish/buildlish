import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Expenses',
    code: 'hrexp_main',
    icon: 'receipt',
    sequence: 10,
    children: [
      { name: 'My reports',   code: 'hrexp_my',      model: 'ExpenseReport', view_type: 'kanban', icon: 'wallet',  sequence: 10 },
      { name: 'All reports',  code: 'hrexp_all',     model: 'ExpenseReport', view_type: 'list',   icon: 'list',    sequence: 20 },
      { name: 'Line items',   code: 'hrexp_lines',   model: 'ExpenseLine',   view_type: 'list',   icon: 'list-tree', sequence: 30 },
      { name: 'Team approvals',code: 'hrexp_team',   model: 'ExpenseReport', view_type: 'kanban', icon: 'users',   sequence: 40 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrexp_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Categories', code: 'hrexp_cats',     model: 'ExpenseCategory', view_type: 'list', icon: 'tag',          sequence: 10 },
      { name: 'Policies',   code: 'hrexp_policies', model: 'ExpensePolicy',   view_type: 'list', icon: 'shield-check', sequence: 20 },
    ],
  },
]
