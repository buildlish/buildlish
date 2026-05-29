import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Incident Report — accident, near-miss, traffic citation, theft,
 * vandalism, damage. Captures who, what, when, and the documentation
 * needed for insurance claims and HR investigations.
 *
 *   reported → under_investigation → resolved → closed
 *                                            ↘ litigation
 */
@Model({
  tableName: 'ops_incident_reports',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IncidentReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // INC/2026/0001
    title: { type: 'string', length: 200 },
    description: { type: 'text' },

    // Classification
    incidentType: {
      type: 'enum',
      enumName: 'ops_incident_type_enum',
      enum: ['accident_minor', 'accident_major', 'near_miss', 'traffic_citation', 'parking_violation', 'theft', 'vandalism', 'breakdown', 'fuel_theft', 'lost_keys', 'other'],
      default: 'accident_minor',
    },
    severity: {
      type: 'enum',
      enumName: 'ops_incident_severity_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
    },

    // Involved parties
    vehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'SET NULL' } },
    driverId: { type: 'uuid', reference: { table: 'ops_drivers', field: 'id', onDelete: 'SET NULL' } },
    thirdPartyName: { type: 'string', length: 200 },                         // other driver / pedestrian
    thirdPartyPhone: { type: 'string', length: 50 },
    thirdPartyVehiclePlate: { type: 'string', length: 50 },
    thirdPartyInsurer: { type: 'string', length: 200 },

    // When + where
    occurredAt: { type: 'datetime', required: true },
    reportedAt: { type: 'datetime' },
    reportedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    locationAddress: { type: 'text' },
    latitude: { type: 'decimal', precision: 10, scale: 7 },
    longitude: { type: 'decimal', precision: 10, scale: 7 },
    weatherConditions: { type: 'string', length: 100 },                      // 'clear' | 'rain' | 'fog' | 'snow' | 'ice'
    roadConditions: { type: 'string', length: 100 },

    // Authorities
    policeReportNumber: { type: 'string', length: 100 },
    policeStation: { type: 'string', length: 200 },
    citationNumber: { type: 'string', length: 100 },
    fineAmount: { type: 'decimal', precision: 18, scale: 4 },
    citationPaidAt: { type: 'date' },

    // Casualties (anonymised counts; details in attached docs)
    injuriesCount: { type: 'integer', default: 0 },
    fatalitiesCount: { type: 'integer', default: 0 },
    requiresMedicalReport: { type: 'boolean', default: false },

    // Damage
    damageDescription: { type: 'text' },
    estimatedRepairCost: { type: 'decimal', precision: 18, scale: 4 },
    actualRepairCost: { type: 'decimal', precision: 18, scale: 4 },
    isVehicleTotalLoss: { type: 'boolean', default: false },

    // Insurance / claim
    insurancePolicyId: { type: 'uuid', reference: { table: 'ops_fleet_insurance_policies', field: 'id', onDelete: 'SET NULL' } },
    claimNumber: { type: 'string', length: 100 },
    claimAmountFiled: { type: 'decimal', precision: 18, scale: 4 },
    claimAmountSettled: { type: 'decimal', precision: 18, scale: 4 },
    claimStatus: {
      type: 'enum',
      enumName: 'ops_incident_claim_status_enum',
      enum: ['none', 'pending', 'submitted', 'in_review', 'approved', 'partial', 'denied', 'paid'],
      default: 'none',
    },

    // Linked work order
    workOrderId: { type: 'uuid', reference: { table: 'ops_maintenance_work_orders', field: 'id', onDelete: 'SET NULL' } },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_incident_state_enum',
      enum: ['reported', 'under_investigation', 'resolved', 'closed', 'litigation', 'reopened'],
      default: 'reported',
      required: true,
    },
    resolutionNotes: { type: 'text' },
    resolvedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },

    // Evidence
    photoUrls: { type: 'jsonb' },
    documentUrls: { type: 'jsonb' },
    witnessStatements: { type: 'jsonb' },                                    // [{ name, phone, statement }]
    dashcamUrl: { type: 'string', length: 500 },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['vehicleId', 'occurredAt'] },
    { columns: ['driverId', 'occurredAt'] },
    { columns: ['state'] },
    { columns: ['severity'] },
    { columns: ['insurancePolicyId'] },
  ]

  static async actionStartInvestigation(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'reported') continue
      await (this as any).update(id, { state: 'under_investigation' })
      eventBus.emit('incident:under_investigation', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} incident(s) under investigation`, type: 'info' as const }
  }

  static async actionResolve(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'resolved') continue
      await (this as any).update(id, { state: 'resolved', resolvedAt: now })
      eventBus.emit('incident:resolved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} incident(s) resolved`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', closedAt: now })
      eventBus.emit('incident:closed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} incident(s) closed`, type: 'success' as const }
  }
}
