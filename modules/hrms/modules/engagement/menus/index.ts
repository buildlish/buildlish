import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Engagement',
    code: 'hreng_main',
    icon: 'heart',
    sequence: 10,
    children: [
      { name: 'My surveys',    code: 'hreng_my_resp',  model: 'SurveyResponse',   view_type: 'list',   icon: 'inbox',   sequence: 10 },
      { name: 'Campaigns',     code: 'hreng_camps',    model: 'SurveyCampaign',   view_type: 'kanban', icon: 'send',    sequence: 20 },
      { name: 'Responses',     code: 'hreng_resps',    model: 'SurveyResponse',   view_type: 'list',   icon: 'list',    sequence: 30 },
      { name: 'Scores',        code: 'hreng_scores',   model: 'EngagementScore',  view_type: 'kanban', icon: 'gauge',   sequence: 40 },
    ],
  },
  {
    name: 'Recognition',
    code: 'hreng_recog',
    icon: 'award',
    sequence: 20,
    children: [
      { name: 'Kudos feed',  code: 'hreng_kudos',  model: 'Kudos',             view_type: 'kanban', icon: 'thumbs-up', sequence: 10 },
      { name: 'Awards',      code: 'hreng_awards', model: 'RecognitionAward',  view_type: 'kanban', icon: 'trophy',    sequence: 20 },
    ],
  },
  {
    name: 'News',
    code: 'hreng_news',
    icon: 'megaphone',
    sequence: 30,
    children: [
      { name: 'Announcements', code: 'hreng_anns', model: 'Announcement', view_type: 'kanban', icon: 'megaphone', sequence: 10 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hreng_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Templates',   code: 'hreng_tpls',  model: 'SurveyTemplate',    view_type: 'list', icon: 'copy',  sequence: 10 },
      { name: 'Questions',   code: 'hreng_qs',    model: 'SurveyQuestion',    view_type: 'list', icon: 'list',  sequence: 20 },
      { name: 'Drivers',     code: 'hreng_drvs',  model: 'EngagementDriver',  view_type: 'list', icon: 'tag',   sequence: 30 },
    ],
  },
]
