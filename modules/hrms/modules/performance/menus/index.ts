import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Performance',
    code: 'hrperf_main',
    icon: 'trending-up',
    sequence: 10,
    children: [
      { name: 'My goals',     code: 'hrperf_my_goals',  model: 'Goal',      view_type: 'kanban', icon: 'target',   sequence: 10 },
      { name: 'All goals',    code: 'hrperf_goals',     model: 'Goal',      view_type: 'list',   icon: 'list',     sequence: 20 },
      { name: 'Check-ins',    code: 'hrperf_checkins',  model: 'GoalCheckIn', view_type: 'list', icon: 'message-square', sequence: 30 },
      { name: 'My appraisal', code: 'hrperf_my_appraisal', model: 'Appraisal', view_type: 'kanban', icon: 'clipboard-check', sequence: 40 },
      { name: 'Appraisals',   code: 'hrperf_appraisals', model: 'Appraisal', view_type: 'list',   icon: 'clipboard-list', sequence: 50 },
      { name: '360° feedback', code: 'hrperf_360',      model: 'Feedback360', view_type: 'kanban', icon: 'message-circle', sequence: 60 },
      { name: 'PIPs',          code: 'hrperf_pip',      model: 'PerformanceImprovementPlan', view_type: 'kanban', icon: 'alert-triangle', sequence: 70 },
    ],
  },
  {
    name: 'KPIs',
    code: 'hrperf_kpis',
    icon: 'gauge',
    sequence: 20,
    children: [
      { name: 'My KPIs',      code: 'hrperf_my_kpis',     model: 'EmployeeKpi', view_type: 'kanban', icon: 'gauge', sequence: 10 },
      { name: 'Assignments',  code: 'hrperf_kpi_assign', model: 'EmployeeKpi', view_type: 'list',   icon: 'list',  sequence: 20 },
      { name: 'KPI catalog',  code: 'hrperf_kpi_catalog',model: 'Kpi',          view_type: 'list',  icon: 'book-open', sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrperf_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Review cycles', code: 'hrperf_cycles', model: 'PerformanceCycle', view_type: 'list', icon: 'calendar-range', sequence: 10 },
    ],
  },
]
