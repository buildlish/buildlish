import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'crm.menu.sales',
    code: 'crm_sales',
    icon: 'trending-up',
    sequence: 10,
    children: [
      // Default deep-link → kanban pipeline
      { name: 'crm.menu.pipeline',      code: 'crm_pipeline',      model: 'CrmLead',     view_id: 'crmlead.kanban',   view_type: 'kanban',   icon: 'columns',         sequence: 10 },
      { name: 'crm.menu.my_pipeline',   code: 'crm_my_pipeline',   model: 'CrmLead',     view_id: 'crmlead.kanban',   view_type: 'kanban',   icon: 'user',            sequence: 15,
        domain: [['ownerId', '=', '{uid}'], ['dateClosed', '=', null]] },
      { name: 'crm.menu.leads',         code: 'crm_leads',         model: 'CrmLead',     view_id: 'crmlead.list',     view_type: 'list',     icon: 'inbox',           sequence: 20,
        domain: [['type', '=', 'lead']] },
      { name: 'crm.menu.opportunities', code: 'crm_opps',          model: 'CrmLead',     view_id: 'crmlead.list',     view_type: 'list',     icon: 'briefcase',       sequence: 30,
        domain: [['type', '=', 'opportunity']] },
      { name: 'crm.menu.activities',    code: 'crm_activities',    model: 'CrmActivity', view_id: 'crmactivity.list', view_type: 'list',     icon: 'calendar-check',  sequence: 40 },
      { name: 'crm.menu.calendar',      code: 'crm_calendar',      model: 'CrmActivity', view_id: 'crmactivity.calendar', view_type: 'calendar', icon: 'calendar',     sequence: 50 },
    ],
  },
  {
    name: 'crm.menu.reporting',
    code: 'crm_reporting',
    icon: 'bar-chart-3',
    sequence: 50,
    children: [
      { name: 'crm.menu.forecast', code: 'crm_forecast', model: 'CrmLead', view_id: 'crmlead.pivot', view_type: 'pivot', icon: 'pie-chart', sequence: 10,
        domain: [['dateClosed', '=', null]] },
      { name: 'crm.menu.won_over_time', code: 'crm_graph', model: 'CrmLead', view_id: 'crmlead.graph', view_type: 'graph', icon: 'line-chart', sequence: 20 },
      { name: 'crm.menu.deadlines', code: 'crm_deadlines', model: 'CrmLead', view_id: 'crmlead.calendar', view_type: 'calendar', icon: 'calendar-clock', sequence: 30 },
    ],
  },
  {
    name: 'crm.menu.config',
    code: 'crm_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'crm.menu.pipelines',     code: 'crm_pipelines',     model: 'CrmPipeline',    view_type: 'list', icon: 'workflow',    sequence: 10 },
      { name: 'crm.menu.stages',        code: 'crm_stages',        model: 'CrmStage',       view_type: 'list', icon: 'columns',     sequence: 20 },
      // Teams live in operations.sales (SalesTeam) — surfaced under the Sales app menu.
      // Sources / Campaigns live in operations.utm (UtmSource / UtmCampaign) — surfaced under the Sales app menu.
      { name: 'crm.menu.tags',          code: 'crm_tags',          model: 'CrmTag',         view_type: 'list', icon: 'tags',        sequence: 70 },
      { name: 'crm.menu.lost_reasons',  code: 'crm_lost_reasons',  model: 'CrmLostReason',  view_type: 'list', icon: 'x-circle',    sequence: 80 },
    ],
  },
]
