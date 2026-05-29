import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Workforce Planning',
    code: 'hrrec_planning',
    icon: 'bar-chart',
    sequence: 5,
    children: [
      { name: 'Staffing plans', code: 'hrrec_sp',   model: 'StaffingPlan',   view_type: 'kanban', icon: 'bar-chart',   sequence: 10 },
      { name: 'Plan lines',     code: 'hrrec_spd',  model: 'StaffingPlanDetail', view_type: 'list', icon: 'list',     sequence: 20 },
      { name: 'Requisitions',   code: 'hrrec_reqs', model: 'JobRequisition', view_type: 'kanban', icon: 'file-plus',   sequence: 30 },
    ],
  },
  {
    name: 'Recruitment',
    code: 'hrrec_main',
    icon: 'megaphone',
    sequence: 10,
    children: [
      { name: 'Pipeline',   code: 'hrrec_pipeline',   model: 'Applicant',  view_type: 'kanban', icon: 'columns',        sequence: 10 },
      { name: 'Applicants', code: 'hrrec_applicants', model: 'Applicant',  view_type: 'list',   icon: 'users',          sequence: 20 },
      { name: 'Interviews', code: 'hrrec_interviews', model: 'Interview',  view_type: 'list',   icon: 'message-square', sequence: 30 },
    ],
  },
  {
    name: 'Openings & Offers',
    code: 'hrrec_open',
    icon: 'briefcase',
    sequence: 20,
    children: [
      { name: 'Job openings',code: 'hrrec_openings', model: 'JobOpening',  view_type: 'list',   icon: 'list',           sequence: 10 },
      { name: 'Offers',      code: 'hrrec_offers',   model: 'JobOffer',    view_type: 'kanban', icon: 'file-signature', sequence: 20 },
      { name: 'Offer terms', code: 'hrrec_oterms',   model: 'JobOfferTerm',view_type: 'list',   icon: 'list-tree',      sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrrec_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Stages', code: 'hrrec_stages', model: 'RecruitmentStage', view_type: 'list', icon: 'flag', sequence: 10 },
    ],
  },
]
