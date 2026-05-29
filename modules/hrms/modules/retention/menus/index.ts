import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Retention',
    code: 'hrret_main',
    icon: 'shield',
    sequence: 10,
    children: [
      { name: 'My team',     code: 'hrret_team',    model: 'EmployeeRetentionScore', view_type: 'kanban', icon: 'users',         sequence: 10 },
      { name: 'Alerts',      code: 'hrret_alerts',  model: 'RetentionAlert',         view_type: 'kanban', icon: 'bell',          sequence: 20 },
      { name: 'All scores',  code: 'hrret_scores',  model: 'EmployeeRetentionScore', view_type: 'list',   icon: 'gauge',         sequence: 30 },
      { name: 'Stay interviews', code: 'hrret_stay',model: 'StayInterview',          view_type: 'kanban', icon: 'message-circle',sequence: 40 },
    ],
  },
  {
    name: 'Analytics',
    code: 'hrret_analytics',
    icon: 'bar-chart',
    sequence: 20,
    children: [
      { name: 'Drivers',     code: 'hrret_drvs',    model: 'RetentionDriver',        view_type: 'list',   icon: 'trending-up',   sequence: 10 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrret_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Risk signals',code: 'hrret_sigs',    model: 'RetentionRiskSignal',    view_type: 'list',   icon: 'sliders',       sequence: 10 },
    ],
  },
]
