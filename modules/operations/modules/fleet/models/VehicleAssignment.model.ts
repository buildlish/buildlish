import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Vehicle Assignment — a driver assigned to a vehicle for a time window.
 *
 * A vehicle's `primaryDriverId` captures the *current* assignment, but
 * audit, payroll, and incident-attribution all need history. Every
 * change emits a row here, with `endedAt` set when superseded.
 *
 *   active → ended (when another assignment starts or vehicle is parked)
 *          ↘ cancelled
 */
@Model({
  tableName: 'ops_vehicle_assignments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class VehicleAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    vehicleId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_vehicles', field: 'id', onDelete: 'CASCADE' },
    },
    driverId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_drivers', field: 'id', onDelete: 'CASCADE' },
    },

    assignmentType: {
      type: 'enum',
      enumName: 'ops_vehicle_assignment_type_enum',
      enum: ['primary', 'shift', 'temporary', 'co_driver', 'training'],
      default: 'primary',
    },

    // Window
    startedAt: { type: 'datetime', required: true },
    endedAt: { type: 'datetime' },                                           // null = still active
    plannedEndAt: { type: 'datetime' },                                      // for temp / training

    // Handover state at assignment
    startOdometerKm: { type: 'decimal', precision: 14, scale: 2 },
    endOdometerKm: { type: 'decimal', precision: 14, scale: 2 },
    startFuelPercent: { type: 'decimal', precision: 5, scale: 2 },
    endFuelPercent: { type: 'decimal', precision: 5, scale: 2 },

    // Inspection at start/end (driver walkaround)
    startConditionNotes: { type: 'text' },
    endConditionNotes: { type: 'text' },
    startPhotoUrls: { type: 'jsonb' },
    endPhotoUrls: { type: 'jsonb' },

    // Approval / responsibility
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'ops_vehicle_assignment_state_enum',
      enum: ['planned', 'active', 'ended', 'cancelled'],
      default: 'active',
      required: true,
    },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['vehicleId', 'startedAt'] },
    { columns: ['driverId', 'startedAt'] },
    { columns: ['state'] },
  ]

  static async actionEnd(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'ended') continue
      await (this as any).update(id, { state: 'ended', endedAt: now })
      eventBus.emit('vehicle_assignment:ended', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} assignment(s) ended`, type: 'info' as const }
  }
}
