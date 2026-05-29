import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Onboarding',
    code: 'hronb_main',
    icon: 'rocket',
    sequence: 10,
    children: [
      { name: 'My plan',     code: 'hronb_my_plan', model: 'OnboardingPlan', view_type: 'kanban', icon: 'play',      sequence: 10 },
      { name: 'All plans',   code: 'hronb_plans',   model: 'OnboardingPlan', view_type: 'kanban', icon: 'columns',   sequence: 20 },
      { name: 'My tasks',    code: 'hronb_my_tasks',model: 'OnboardingTask', view_type: 'list',   icon: 'check-square', sequence: 30 },
      { name: 'All tasks',   code: 'hronb_tasks',   model: 'OnboardingTask', view_type: 'list',   icon: 'list-tree', sequence: 40 },
    ],
  },
  {
    name: 'Offboarding',
    code: 'hronb_off',
    icon: 'log-out',
    sequence: 20,
    children: [
      { name: 'Exit pipelines', code: 'hronb_exit_plans',  model: 'OnboardingPlan', view_type: 'kanban', icon: 'log-out',         sequence: 10 },
      { name: 'Exit interviews', code: 'hronb_interviews', model: 'ExitInterview',  view_type: 'kanban', icon: 'message-circle',  sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hronb_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Templates',      code: 'hronb_tpls',  model: 'OnboardingTemplate',     view_type: 'list', icon: 'copy', sequence: 10 },
      { name: 'Template tasks', code: 'hronb_ttsks', model: 'OnboardingTemplateTask', view_type: 'list', icon: 'list', sequence: 20 },
    ],
  },
]
