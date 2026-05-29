import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Route — a planned sequence of stops served by one vehicle on one day
 * (or shift). Routes are templates for daily dispatch — the actual
 * execution lives on `ShippingManifest` rows linked to this route.
 *
 *   draft → optimised → published → in_progress → completed
 *                                              ↘ cancelled
 *
 * The route engine consumes `RouteStop` children + vehicle capacity to
 * suggest an optimal sequence (Clarke-Wright, OR-Tools, etc.). The
 * winning sequence is stored back on the stops as `sequence`.
 */
@Model({
  tableName: 'ops_routes',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Route extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Scheduling
    routeType: {
      type: 'enum',
      enumName: 'ops_route_type_enum',
      enum: ['daily', 'weekly', 'on_demand', 'recurring', 'long_haul'],
      default: 'daily',
    },
    plannedDate: { type: 'date' },
    plannedStartAt: { type: 'datetime' },
    plannedEndAt: { type: 'datetime' },
    actualStartAt: { type: 'datetime' },
    actualEndAt: { type: 'datetime' },

    // Resources assigned
    vehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'SET NULL' } },
    driverId: { type: 'uuid', reference: { table: 'ops_drivers', field: 'id', onDelete: 'SET NULL' } },
    helperIds: { type: 'jsonb' },                                            // additional crew

    // Origin
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    originLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Zones covered (drives auto-assignment of new shipments to this route)
    zoneIds: { type: 'jsonb' },

    // Aggregate metrics (refreshed from stops)
    stopCount: { type: 'integer', default: 0 },
    plannedDistanceKm: { type: 'decimal', precision: 12, scale: 2 },
    actualDistanceKm: { type: 'decimal', precision: 12, scale: 2 },
    plannedDurationMinutes: { type: 'integer' },
    actualDurationMinutes: { type: 'integer' },
    plannedWeight: { type: 'decimal', precision: 14, scale: 4 },
    plannedVolume: { type: 'decimal', precision: 14, scale: 4 },

    // Capacity usage (0..100% vs vehicle.capacity*)
    weightUtilizationPercent: { type: 'decimal', precision: 6, scale: 3 },
    volumeUtilizationPercent: { type: 'decimal', precision: 6, scale: 3 },

    // Optimisation
    optimisedAt: { type: 'datetime' },
    optimisationAlgorithm: { type: 'string', length: 60 },                   // 'clarke_wright' | 'or_tools' | 'manual'

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_route_state_enum',
      enum: ['draft', 'optimised', 'published', 'in_progress', 'completed', 'cancelled'],
      default: 'draft',
      required: true,
    },

    // Geometry
    plannedPolyline: { type: 'text' },                                       // encoded polyline of planned path
    actualTrackUrl: { type: 'string', length: 500 },                         // GPS breadcrumb track

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['plannedDate'] },
    { columns: ['state'] },
    { columns: ['vehicleId'] },
    { columns: ['driverId'] },
  ]

  static async actionOptimise(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'optimised', optimisedAt: now })
      eventBus.emit('route:optimise_requested', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} route(s) optimising`, type: 'info' as const }
  }

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'published') continue
      await (this as any).update(id, { state: 'published' })
      eventBus.emit('route:published', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} route(s) published`, type: 'success' as const }
  }

  static async actionStart(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'in_progress') continue
      await (this as any).update(id, { state: 'in_progress', actualStartAt: now })
      eventBus.emit('route:started', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} route(s) started`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', actualEndAt: now })
      eventBus.emit('route:completed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} route(s) completed`, type: 'success' as const }
  }
}
