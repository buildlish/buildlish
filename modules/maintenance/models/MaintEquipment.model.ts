import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * MaintEquipment — one maintainable asset: a CNC machine, an HVAC unit,
 * a delivery truck, a forklift. Distinct from `acc_capital_assets`
 * (which is the depreciation record) — this one is the operational
 * record with serial, location, condition, meters, downtime stats.
 */
@Model({ tableName: 'maint_equipment', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MaintEquipment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    categoryId: { type: 'uuid', reference: { table: 'maint_equipment_categories', field: 'id', onDelete: 'SET NULL' } },
    parentEquipmentId: { type: 'uuid', reference: { table: 'maint_equipment', field: 'id', onDelete: 'SET NULL' } },
    capitalAssetId: { type: 'uuid', reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'SET NULL' } },
    fleetVehicleId: { type: 'uuid', reference: { table: 'ops_fleet_vehicles', field: 'id', onDelete: 'SET NULL' } },
    serialNumber: { type: 'string', length: 200 },
    barcode: { type: 'string', length: 200 },
    qrCodeUrl: { type: 'string', length: 1000 },
    manufacturer: { type: 'string', length: 200 },
    modelName: { type: 'string', length: 200 },
    modelYear: { type: 'integer' },
    purchaseDate: { type: 'date' },
    commissionDate: { type: 'date' },
    decommissionDate: { type: 'date' },
    warrantyStartDate: { type: 'date' },
    warrantyExpiresAt: { type: 'date' },
    locationName: { type: 'string', length: 200 },
    siteName: { type: 'string', length: 200 },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    assignedTeamId: { type: 'uuid', reference: { table: 'maint_teams', field: 'id', onDelete: 'SET NULL' } },
    assignedTechnicianId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    criticality: {
      type: 'enum', enumName: 'maint_equipment_criticality_enum',
      enum: ['critical', 'high', 'medium', 'low', 'cosmetic'],
      default: 'medium',
    },
    condition: {
      type: 'enum', enumName: 'maint_equipment_condition_enum',
      enum: ['excellent', 'good', 'fair', 'poor', 'failing', 'broken_down', 'awaiting_disposal'],
      default: 'good',
    },
    state: {
      type: 'enum', enumName: 'maint_equipment_state_enum',
      enum: ['available', 'in_use', 'under_maintenance', 'out_of_service', 'awaiting_parts', 'on_loan', 'standby', 'retired'],
      required: true, default: 'available',
    },
    meterKind: {
      type: 'enum', enumName: 'maint_equipment_meter_kind_enum',
      enum: ['hours', 'kilometres', 'miles', 'cycles', 'units_produced', 'starts', 'kwh', 'no_meter'],
      default: 'hours',
    },
    meterCurrentReading: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    meterUnit: { type: 'string', length: 30 },
    nextPmDueDate: { type: 'date' },
    nextPmDueMeterReading: { type: 'decimal', precision: 18, scale: 4 },
    lastMaintenanceDate: { type: 'date' },
    mtbfHours: { type: 'decimal', precision: 12, scale: 2 },
    mttrHours: { type: 'decimal', precision: 12, scale: 2 },
    downtimeHoursLast30d: { type: 'decimal', precision: 12, scale: 2, default: 0 },
    availabilityPctLast30d: { type: 'decimal', precision: 5, scale: 2 },
    openRequestsCount: { type: 'integer', default: 0 },
    documentsAttachedCount: { type: 'integer', default: 0 },
    purchaseCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    photoUrl: { type: 'string', length: 1000 },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['serialNumber'] },
    { columns: ['categoryId'] },
    { columns: ['state', 'criticality'] },
    { columns: ['assignedTeamId'] },
    { columns: ['nextPmDueDate'] },
  ]

  static async actionMarkOutOfService(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'out_of_service' })
      eventBus.emit('maintenance:equipment_out_of_service', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} equipment marked out of service`, type: 'warning' as const }
  }
}
