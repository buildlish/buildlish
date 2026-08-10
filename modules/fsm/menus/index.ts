import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Dispatch',
    code: 'fsm_dispatch',
    icon: 'route',
    sequence: 10,
    children: [
      { name: 'Work orders',     code: 'fsm_wo',          model: 'FsmWorkOrder',       view_type: 'list',   icon: 'clipboard-list', sequence: 10 },
      { name: 'Pipeline',        code: 'fsm_wo_kanban',   model: 'FsmWorkOrder',       view_id: 'fsmworkorder.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Schedule board',  code: 'fsm_wo_calendar', model: 'FsmWorkOrder',       view_id: 'fsmworkorder.calendar', view_type: 'calendar', icon: 'calendar-clock', sequence: 14 },
      { name: 'Visits',          code: 'fsm_visits',      model: 'FsmServiceVisit',    view_type: 'list',   icon: 'map-pin',        sequence: 20 },
      { name: 'Dispatch runs',   code: 'fsm_dispatch_runs',model:'FsmDispatchRun',     view_type: 'list',   icon: 'route',          sequence: 30 },
      { name: 'Parts consumption',code:'fsm_parts',       model: 'FsmPartsConsumption',view_type: 'list',   icon: 'package',        sequence: 40 },
    ],
  },
  {
    name: 'Field team',
    code: 'fsm_team',
    icon: 'users',
    sequence: 20,
    children: [
      { name: 'Technicians',     code: 'fsm_techs',       model: 'FsmTechnician',      view_type: 'list',   icon: 'user-cog',       sequence: 10 },
      { name: 'Technician map',  code: 'fsm_techs_kanban',model: 'FsmTechnician',      view_id: 'fsmtechnician.kanban', view_type: 'kanban', icon: 'map', sequence: 12 },
      { name: 'Skills',          code: 'fsm_skills',      model: 'FsmSkill',           view_type: 'list',   icon: 'award',          sequence: 20 },
    ],
  },
  {
    name: 'Contracts',
    code: 'fsm_contracts',
    icon: 'file-signature',
    sequence: 30,
    children: [
      { name: 'Service contracts', code: 'fsm_contracts_list', model: 'FsmServiceContract', view_type: 'list', icon: 'file-text',    sequence: 10 },
      { name: 'Pipeline',          code: 'fsm_contracts_kb',   model: 'FsmServiceContract', view_id: 'fsmservicecontract.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
    ],
  },
]
