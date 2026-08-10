import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Tickets',
    code: 'helpdesk_main',
    icon: 'life-buoy',
    sequence: 10,
    children: [
      { name: 'All tickets',     code: 'hd_tickets_all',  model: 'HelpdeskTicket', view_type: 'list',   icon: 'list',           sequence: 10 },
      { name: 'Pipeline',        code: 'hd_tickets_kanban', model: 'HelpdeskTicket', view_id: 'helpdeskticket.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'My tickets',      code: 'hd_tickets_mine', model: 'HelpdeskTicket', view_type: 'list',   icon: 'user-check',     sequence: 20 },
      { name: 'Unassigned',      code: 'hd_tickets_un',   model: 'HelpdeskTicket', view_type: 'list',   icon: 'inbox',          sequence: 22 },
      { name: 'Overdue / SLA breached', code: 'hd_tickets_overdue', model: 'HelpdeskTicket', view_type: 'list', icon: 'alert-triangle', sequence: 24 },
      { name: 'Messages',        code: 'hd_messages',     model: 'HelpdeskTicketMessage', view_type: 'list', icon: 'message-square', sequence: 30 },
      { name: 'CSAT responses',  code: 'hd_satisfaction', model: 'HelpdeskTicketSatisfaction', view_type: 'list', icon: 'smile',  sequence: 40 },
    ],
  },
  {
    name: 'Reports',
    code: 'helpdesk_reports',
    icon: 'bar-chart-2',
    sequence: 30,
    children: [
      { name: 'Ticket volume',   code: 'hd_rep_volume',  model: 'HelpdeskTicket', view_id: 'helpdeskticket.graph_volume', view_type: 'graph', icon: 'line-chart', sequence: 10 },
      { name: 'Queue performance', code: 'hd_rep_queues',model: 'HelpdeskQueue',  view_type: 'list',   icon: 'gauge',          sequence: 20 },
      { name: 'Agent leaderboard', code: 'hd_rep_agents',model: 'HelpdeskTicket', view_id: 'helpdeskticket.pivot_agent', view_type: 'pivot', icon: 'trophy',     sequence: 30 },
      { name: 'CSAT trend',      code: 'hd_rep_csat',    model: 'HelpdeskTicketSatisfaction', view_id: 'helpdeskticketsatisfaction.graph', view_type: 'graph', icon: 'heart',     sequence: 40 },
    ],
  },
  {
    name: 'Setup',
    code: 'helpdesk_setup',
    icon: 'settings-2',
    sequence: 90,
    children: [
      { name: 'Queues',          code: 'hd_queues',      model: 'HelpdeskQueue',         view_type: 'list', icon: 'inbox',    sequence: 10 },
      { name: 'SLA policies',    code: 'hd_sla',         model: 'HelpdeskSlaPolicy',     view_type: 'list', icon: 'timer',    sequence: 20 },
      { name: 'Tags',            code: 'hd_tags',        model: 'HelpdeskTicketTag',     view_type: 'list', icon: 'tags',     sequence: 30 },
      { name: 'Canned responses',code: 'hd_canned',      model: 'HelpdeskCannedResponse', view_type: 'list', icon: 'message-square-text', sequence: 40 },
    ],
  },
]
