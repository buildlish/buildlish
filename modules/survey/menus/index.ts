import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Surveys',
    code: 'survey_main', icon: 'clipboard-list', sequence: 10,
    children: [
      { name: 'All surveys',  code: 'sv_all',       model: 'SurveySurvey',     view_type: 'list',   icon: 'list',          sequence: 10 },
      { name: 'Pipeline',     code: 'sv_kanban',    model: 'SurveySurvey',     view_id: 'surveysurvey.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Responses',    code: 'sv_responses', model: 'SurveyResponse',   view_type: 'list',   icon: 'inbox',         sequence: 20 },
      { name: 'Invitations',  code: 'sv_invites',   model: 'SurveyInvitation', view_type: 'list',   icon: 'mail',          sequence: 30 },
      { name: 'Follow-ups',   code: 'sv_followups', model: 'SurveyResponse',   view_type: 'list',   icon: 'flag',          sequence: 40 },
      { name: 'NPS dashboard',code: 'sv_nps',       model: 'SurveyResponse',   view_type: 'kanban', icon: 'trending-up',   sequence: 50 },
    ],
  },
  {
    name: 'Setup',
    code: 'survey_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Pages',     code: 'sv_pages',     model: 'SurveyPage',           view_type: 'list', icon: 'layout',     sequence: 10 },
      { name: 'Questions', code: 'sv_questions', model: 'SurveyQuestion',       view_type: 'list', icon: 'help-circle', sequence: 20 },
      { name: 'Options',   code: 'sv_options',   model: 'SurveyQuestionOption', view_type: 'list', icon: 'list-checks', sequence: 30 },
    ],
  },
]
