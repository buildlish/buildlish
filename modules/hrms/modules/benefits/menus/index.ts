import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Benefits',
    code: 'hrben_main',
    icon: 'shield',
    sequence: 10,
    children: [
      { name: 'My benefits',        code: 'hrben_mine',    model: 'BenefitEnrollment',      view_type: 'kanban', icon: 'user',          sequence: 10 },
      { name: 'All enrollments',    code: 'hrben_all',     model: 'BenefitEnrollment',      view_type: 'list',   icon: 'list',          sequence: 20 },
      { name: 'Open windows',       code: 'hrben_windows', model: 'BenefitEnrollmentWindow',view_type: 'kanban', icon: 'calendar-plus', sequence: 30 },
      { name: 'Claims',             code: 'hrben_claims',  model: 'BenefitClaim',           view_type: 'kanban', icon: 'receipt',       sequence: 40 },
      { name: 'AI-flagged claims',  code: 'hrben_flagged', model: 'BenefitClaim',           view_type: 'list',   icon: 'alert-triangle',sequence: 50 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrben_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Carriers', code: 'hrben_carriers', model: 'BenefitCarrier', view_type: 'kanban', icon: 'building', sequence: 10 },
      { name: 'Plans',    code: 'hrben_plans',    model: 'BenefitPlan',    view_type: 'kanban', icon: 'file-check', sequence: 20 },
    ],
  },
]
