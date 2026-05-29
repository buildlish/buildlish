import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Talent Review',
    code: 'hrtr_main',
    icon: 'grid',
    sequence: 10,
    children: [
      { name: '9-box grid',      code: 'hrtr_9box',     model: 'TalentReviewBox',     view_type: 'kanban', icon: 'grid',      sequence: 10 },
      { name: 'All placements',  code: 'hrtr_boxes',    model: 'TalentReviewBox',     view_type: 'list',   icon: 'list',      sequence: 20 },
      { name: 'Review cycles',   code: 'hrtr_cycles',   model: 'TalentReviewCycle',   view_type: 'list',   icon: 'calendar-range', sequence: 30 },
    ],
  },
  {
    name: 'Succession',
    code: 'hrtr_succession',
    icon: 'git-branch',
    sequence: 20,
    children: [
      { name: 'Succession plans', code: 'hrtr_sp',      model: 'SuccessionPlan',      view_type: 'kanban', icon: 'shield-check', sequence: 10 },
      { name: 'Talent pools',     code: 'hrtr_pools',   model: 'TalentPool',          view_type: 'kanban', icon: 'users-round',  sequence: 20 },
      { name: 'Pool members',     code: 'hrtr_members', model: 'TalentPoolMember',    view_type: 'list',   icon: 'users',        sequence: 30 },
    ],
  },
  {
    name: 'Competencies',
    code: 'hrtr_comp',
    icon: 'star',
    sequence: 30,
    children: [
      { name: 'My competencies', code: 'hrtr_my_comp', model: 'EmployeeCompetency',   view_type: 'list', icon: 'star',        sequence: 10 },
      { name: 'All competencies',code: 'hrtr_emp_comp',model: 'EmployeeCompetency',   view_type: 'list', icon: 'list',        sequence: 20 },
      { name: 'Frameworks',      code: 'hrtr_cf',      model: 'CompetencyFramework',  view_type: 'list', icon: 'book-open',   sequence: 30 },
      { name: 'Career paths',    code: 'hrtr_paths',   model: 'CareerPath',           view_type: 'list', icon: 'route',       sequence: 40 },
    ],
  },
]
