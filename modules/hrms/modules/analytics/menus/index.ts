import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'HR Analytics',
    code: 'hran_main',
    icon: 'bar-chart',
    sequence: 10,
    children: [
      { name: 'Dashboards',      code: 'hran_dash',   model: 'HrDashboard',        view_type: 'kanban', icon: 'layout-dashboard', sequence: 10 },
      { name: 'KPI snapshots',   code: 'hran_kpi',    model: 'HrKpiSnapshot',      view_type: 'list',   icon: 'activity',        sequence: 20 },
      { name: 'Anomalies',       code: 'hran_anom',   model: 'HrKpiSnapshot',      view_type: 'list',   icon: 'alert-triangle',  sequence: 30 },
      { name: 'Saved reports',   code: 'hran_rep',    model: 'HrSavedReport',      view_type: 'list',   icon: 'file-text',       sequence: 40 },
    ],
  },
  {
    name: 'Workforce Planning',
    code: 'hran_plan',
    icon: 'users',
    sequence: 20,
    children: [
      { name: 'Headcount plans', code: 'hran_hc',     model: 'HeadcountPlan',      view_type: 'kanban', icon: 'user-plus',       sequence: 10 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hran_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Widgets', code: 'hran_widgets', model: 'HrDashboardWidget', view_type: 'list', icon: 'square', sequence: 10 },
    ],
  },
]
