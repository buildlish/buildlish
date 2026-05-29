import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Check-ins',
    code: 'hrci_main',
    icon: 'message-circle',
    sequence: 10,
    children: [
      { name: 'My 1:1s',       code: 'hrci_my_1on1', model: 'OneOnOne',         view_type: 'kanban', icon: 'users',          sequence: 10 },
      { name: 'All 1:1s',      code: 'hrci_1on1',    model: 'OneOnOne',         view_type: 'list',   icon: 'list',           sequence: 20 },
      { name: 'My check-in',   code: 'hrci_my_wk',   model: 'WeeklyCheckin',    view_type: 'kanban', icon: 'inbox',          sequence: 30 },
      { name: 'Team check-ins',code: 'hrci_team_wk', model: 'WeeklyCheckin',    view_type: 'kanban', icon: 'columns',        sequence: 40 },
      { name: 'Action items',  code: 'hrci_notes',   model: 'OneOnOneNote',     view_type: 'list',   icon: 'check-square',   sequence: 50 },
      { name: 'High-fives',    code: 'hrci_hf',      model: 'HighFive',         view_type: 'list',   icon: 'thumbs-up',      sequence: 60 },
    ],
  },
  {
    name: 'Growth',
    code: 'hrci_growth',
    icon: 'trending-up',
    sequence: 20,
    children: [
      { name: 'My development', code: 'hrci_my_dg', model: 'DevelopmentGoal',     view_type: 'kanban', icon: 'target',         sequence: 10 },
      { name: 'All dev goals',  code: 'hrci_dg',    model: 'DevelopmentGoal',     view_type: 'list',   icon: 'list',           sequence: 20 },
      { name: 'Career conversations', code: 'hrci_cc', model: 'CareerConversation', view_type: 'kanban', icon: 'compass',     sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrci_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Templates', code: 'hrci_tpls', model: 'CheckinTemplate', view_type: 'list', icon: 'copy', sequence: 10 },
    ],
  },
]
