import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Fleet',
    code: 'opsflt_main',
    icon: 'truck',
    sequence: 10,
    children: [
      { name: 'Vehicles',    code: 'opsflt_veh',  model: 'Vehicle',           view_type: 'kanban', icon: 'truck',          sequence: 10 },
      { name: 'Drivers',     code: 'opsflt_drv',  model: 'Driver',            view_type: 'kanban', icon: 'user',           sequence: 20 },
      { name: 'Assignments', code: 'opsflt_asn',  model: 'VehicleAssignment', view_type: 'list',   icon: 'user-check',     sequence: 30 },
    ],
  },
  {
    name: 'Maintenance',
    code: 'opsflt_maint',
    icon: 'wrench',
    sequence: 20,
    children: [
      { name: 'Work orders',  code: 'opsflt_wo',     model: 'MaintenanceWorkOrder', view_type: 'kanban', icon: 'wrench',          sequence: 10 },
      { name: 'Schedules',    code: 'opsflt_msch',   model: 'MaintenanceSchedule',  view_type: 'list',   icon: 'calendar-clock',  sequence: 20 },
    ],
  },
  {
    name: 'Operations',
    code: 'opsflt_ops',
    icon: 'activity',
    sequence: 30,
    children: [
      { name: 'Fuel logs',   code: 'opsflt_fuel', model: 'FuelLog',         view_type: 'list', icon: 'fuel',         sequence: 10 },
      { name: 'Odometer',    code: 'opsflt_odo',  model: 'OdometerReading', view_type: 'list', icon: 'gauge',        sequence: 20 },
      { name: 'Incidents',   code: 'opsflt_inc',  model: 'IncidentReport',  view_type: 'kanban', icon: 'alert-triangle', sequence: 30 },
    ],
  },
  {
    name: 'Compliance',
    code: 'opsflt_compl',
    icon: 'shield-check',
    sequence: 40,
    children: [
      { name: 'Insurance policies', code: 'opsflt_ins', model: 'FleetInsurancePolicy', view_type: 'list', icon: 'shield', sequence: 10 },
    ],
  },
]
