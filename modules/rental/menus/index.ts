import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Rentals',
    code: 'rental_main', icon: 'key-round', sequence: 10,
    children: [
      { name: 'All orders',  code: 'rt_orders',  model: 'RentOrder',       view_type: 'list',   icon: 'list',          sequence: 10 },
      { name: 'Pipeline',    code: 'rt_kanban',  model: 'RentOrder',       view_id: 'rentorder.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Calendar',    code: 'rt_cal',     model: 'RentOrder',       view_type: 'calendar', icon: 'calendar',    sequence: 14 },
      { name: 'Pickups today', code: 'rt_pickup', model: 'RentOrder',      view_type: 'list',   icon: 'log-out',       sequence: 16 },
      { name: 'Returns today', code: 'rt_return', model: 'RentOrder',      view_type: 'list',   icon: 'log-in',        sequence: 18 },
      { name: 'Overdue',     code: 'rt_overdue', model: 'RentOrder',       view_type: 'list',   icon: 'alarm-clock',   sequence: 20 },
      { name: 'Order lines', code: 'rt_lines',   model: 'RentOrderLine',   view_type: 'list',   icon: 'list-checks',   sequence: 30 },
      { name: 'Handovers',   code: 'rt_hand',    model: 'RentHandover',    view_type: 'list',   icon: 'handshake',     sequence: 40 },
      { name: 'Damage reports', code: 'rt_dmg',  model: 'RentDamageReport',view_type: 'list',   icon: 'shield-alert',  sequence: 50 },
    ],
  },
  {
    name: 'Fleet',
    code: 'rental_fleet', icon: 'package', sequence: 20,
    children: [
      { name: 'Rentable items',    code: 'rt_tpls', model: 'RentTemplateFacet', view_type: 'list', icon: 'package',  sequence: 10 },
      { name: 'Units',             code: 'rt_inst', model: 'RentInstanceFacet', view_type: 'list', icon: 'box',      sequence: 20 },
      { name: 'By state',          code: 'rt_inst_kb', model: 'RentInstanceFacet', view_id: 'rentinstancefacet.kanban', view_type: 'kanban', icon: 'columns', sequence: 22 },
    ],
  },
  {
    name: 'Setup',
    code: 'rental_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Pricing rules', code: 'rt_prc', model: 'RentPricingRule', view_type: 'list', icon: 'percent', sequence: 10 },
    ],
  },
]
