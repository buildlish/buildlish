import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Logistics',
    code: 'opsship_main',
    icon: 'truck',
    sequence: 10,
    children: [
      { name: 'Today routes',    code: 'opsship_today',   model: 'Route',             view_type: 'kanban', icon: 'calendar-check', sequence: 10 },
      { name: 'Routes',          code: 'opsship_routes',  model: 'Route',             view_type: 'list',   icon: 'route',          sequence: 20 },
      { name: 'Route stops',     code: 'opsship_stops',   model: 'RouteStop',         view_type: 'list',   icon: 'list-checks',    sequence: 30 },
      { name: 'Manifests',       code: 'opsship_man',     model: 'ShippingManifest',  view_type: 'list',   icon: 'clipboard-list', sequence: 40 },
    ],
  },
  {
    name: 'Shipments',
    code: 'opsship_ship',
    icon: 'package',
    sequence: 20,
    children: [
      { name: 'Shipments',       code: 'opsship_shipments', model: 'Shipment',       view_type: 'list',   icon: 'package',  sequence: 10 },
      { name: 'Waybills',        code: 'opsship_wb',        model: 'Waybill',        view_type: 'list',   icon: 'file-text', sequence: 20 },
      { name: 'Tracking events', code: 'opsship_events',    model: 'TrackingEvent',  view_type: 'list',   icon: 'activity', sequence: 30 },
    ],
  },
  // Fleet menu (Vehicles + Drivers) moved to operations.fleet module.
  {
    name: 'Configuration',
    code: 'opsship_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Carriers',         code: 'opsship_carriers', model: 'Carrier',        view_type: 'list', icon: 'truck',  sequence: 10 },
      { name: 'Delivery methods', code: 'opsship_methods',  model: 'DeliveryMethod', view_type: 'list', icon: 'route',  sequence: 20 },
      { name: 'Delivery zones',   code: 'opsship_zones',    model: 'DeliveryZone',   view_type: 'list', icon: 'map',    sequence: 30 },
      { name: 'Rate cards',       code: 'opsship_rates',    model: 'RateCard',       view_type: 'list', icon: 'tag',    sequence: 40 },
    ],
  },
]
