import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Operations',
    code: 'opsinv_ops',
    icon: 'arrow-left-right',
    sequence: 10,
    children: [
      { name: 'Stock entries',  code: 'opsinv_entries', model: 'StockEntry',       view_type: 'list', icon: 'clipboard-list', sequence: 10 },
      { name: 'Stock moves',    code: 'opsinv_moves',   model: 'StockMove',        view_type: 'list', icon: 'move-3d',        sequence: 20 },
      { name: 'Reservations',   code: 'opsinv_resv',    model: 'StockReservation', view_type: 'list', icon: 'lock',           sequence: 30 },
    ],
  },
  {
    name: 'Inventory',
    code: 'opsinv_inv',
    icon: 'boxes',
    sequence: 20,
    children: [
      { name: 'Stock units',  code: 'opsinv_units',  model: 'StockUnit',  view_type: 'list', icon: 'box',             sequence: 10 },
      { name: 'Stock levels', code: 'opsinv_levels', model: 'StockLevel', view_type: 'list', icon: 'gauge',           sequence: 20 },
      { name: 'Lots',         code: 'opsinv_lots',   model: 'StockLot',   view_type: 'list', icon: 'package-search',  sequence: 30 },
      { name: 'Costing layers', code: 'opsinv_cost', model: 'CostingLayer', view_type: 'list', icon: 'layers',        sequence: 40 },
    ],
  },
  {
    name: 'Configuration',
    code: 'opsinv_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Warehouses',     code: 'opsinv_wh',     model: 'Warehouse',     view_type: 'list', icon: 'warehouse',  sequence: 10 },
      { name: 'Locations',      code: 'opsinv_loc',    model: 'StockLocation', view_type: 'list', icon: 'map-pin',    sequence: 20 },
      { name: 'Tracking types', code: 'opsinv_track',  model: 'TrackingType',  view_type: 'list', icon: 'fingerprint',sequence: 30 },
    ],
  },
]
