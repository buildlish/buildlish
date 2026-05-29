import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Maintenance Work Order — a single service event on a vehicle.
 *
 *   draft → scheduled → in_progress → completed → invoiced
 *                                              ↘ cancelled
 *
 * Created from:
 *   - a `MaintenanceSchedule` reaching its threshold (`source=preventive`)
 *   - a driver-reported issue or telematics alert (`source=breakdown`)
 *   - inspection / safety findings (`source=inspection`)
 *
 * On `completed`, emits `maintenance_wo:completed` which updates the
 * source schedule's `lastCompletedAt` / `nextDueAt`.
 */
@Model({
  tableName: 'ops_maintenance_work_orders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MaintenanceWorkOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // WO/2026/0001
    title: { type: 'string', length: 200 },
    description: { type: 'text' },

    vehicleId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_vehicles', field: 'id', onDelete: 'RESTRICT' },
    },
    scheduleId: { type: 'uuid', reference: { table: 'ops_maintenance_schedules', field: 'id', onDelete: 'SET NULL' } },

    // Why
    source: {
      type: 'enum',
      enumName: 'ops_maintenance_wo_source_enum',
      enum: ['preventive', 'breakdown', 'inspection', 'accident', 'recall', 'customer_request', 'other'],
      default: 'preventive',
    },
    priority: {
      type: 'enum',
      enumName: 'ops_maintenance_wo_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent', 'safety_critical'],
      default: 'normal',
    },
    reportedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reportedAt: { type: 'datetime' },

    // Symptoms / scope
    serviceTypes: { type: 'jsonb' },                                         // ['oil_change', 'tire_rotation']
    symptomNotes: { type: 'text' },
    workPerformedNotes: { type: 'text' },

    // Resource assignment
    assignedTechnicianId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },     // external garage
    workshopName: { type: 'string', length: 200 },

    // Schedule
    scheduledAt: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    estimatedDurationHours: { type: 'decimal', precision: 6, scale: 2 },
    actualDurationHours: { type: 'decimal', precision: 6, scale: 2 },

    // Vehicle state at service
    odometerAtServiceKm: { type: 'decimal', precision: 14, scale: 2 },
    engineHoursAtService: { type: 'decimal', precision: 10, scale: 2 },

    // Cost breakdown
    labourCost: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    partsCost: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    otherCost: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalCost: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Parts used (simple jsonb until parts catalog is integrated)
    parts: { type: 'jsonb' },                                                // [{ name, qty, unitCost }]

    // Invoice / claim links
    vendorBillId: { type: 'uuid', reference: { table: 'ops_vendor_bills', field: 'id', onDelete: 'SET NULL' } },
    warrantyClaimNumber: { type: 'string', length: 100 },
    isWarrantyCovered: { type: 'boolean', default: false },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_maintenance_wo_state_enum',
      enum: ['draft', 'scheduled', 'in_progress', 'awaiting_parts', 'completed', 'invoiced', 'cancelled'],
      default: 'draft',
      required: true,
    },

    // Aftermath
    downtimeHours: { type: 'decimal', precision: 8, scale: 2 },              // vehicle unavailable
    requiresReinspection: { type: 'boolean', default: false },
    reinspectionPassed: { type: 'boolean' },

    attachments: { type: 'jsonb' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['vehicleId', 'scheduledAt'] },
    { columns: ['state'] },
    { columns: ['priority'] },
    { columns: ['source'] },
    { columns: ['vendorId'] },
  ]

  static async actionSchedule(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state !== 'draft') continue
      await (this as any).update(id, { state: 'scheduled' })
      eventBus.emit('maintenance_wo:scheduled', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} work order(s) scheduled`, type: 'info' as const }
  }

  static async actionStart(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'in_progress') continue
      await (this as any).update(id, { state: 'in_progress', startedAt: now })
      eventBus.emit('maintenance_wo:started', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} work order(s) started`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: now })
      eventBus.emit('maintenance_wo:completed', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} work order(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const w: any = await (this as any).findById(id)
      if (!w || w.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('maintenance_wo:cancelled', { id, ...w })
    }
    return { effect: 'reload' as const, message: `${ids.length} work order(s) cancelled`, type: 'warning' as const }
  }
}
