import { BaseModel, Model } from '@buildlish/core'

/**
 * Workstation — a physical or virtual resource where OperationSteps
 * happen (a CNC machine, an oven, an assembly bench, a software build
 * runner). Equivalent to ERPNext's "Workstation" / Odoo's `mrp.workcenter`,
 * but with cleaner naming and richer scheduling primitives.
 *
 *   - `capacityPerHour` + `efficiencyPct` together give realistic
 *     throughput. Odoo separates these into two near-identical fields
 *     on workcenter + workcenter.capacity.
 *   - `calendarTemplate` (jsonb) holds the working hours / shift pattern
 *     so the scheduler can place runs realistically without a separate
 *     calendar entity per workstation.
 *   - `costingMode` (`time_based` / `output_based` / `flat_per_run`)
 *     lets the engine cost differently for machines vs labour vs hybrids.
 *   - `parallelSlots` — N units of the same machine model occupying one
 *     row, the scheduler treats each slot independently.
 */
@Model({
  tableName: 'ops_workstations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Workstation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    workstationKind: {
      type: 'enum',
      enumName: 'ops_workstation_kind_enum',
      enum: ['machine', 'manual_bench', 'inspection', 'oven_kiln', 'reactor', 'software_runner', 'virtual'],
      required: true,
      default: 'machine',
    },

    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    locationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },

    // ─── Capacity ───────────────────────────────────────────────────
    parallelSlots: { type: 'integer', default: 1 },                             // identical machines counted as one station
    capacityPerHour: { type: 'decimal', precision: 18, scale: 4 },              // theoretical units/hr
    efficiencyPct: { type: 'decimal', precision: 5, scale: 2, default: '100.00' },
    maxConcurrentRuns: { type: 'integer', default: 1 },

    // ─── Scheduling ─────────────────────────────────────────────────
    calendarTemplate: { type: 'jsonb' },
    /**
     * { timezone: 'Asia/Riyadh',
     *   shifts: [ { dow:[0,1,2,3,4], from:'08:00', to:'17:00' } ],
     *   holidays: ['2026-09-23'] }
     */

    // ─── Costing ────────────────────────────────────────────────────
    costingMode: {
      type: 'enum',
      enumName: 'ops_workstation_costing_mode_enum',
      enum: ['time_based', 'output_based', 'flat_per_run'],
      required: true,
      default: 'time_based',
    },
    costPerHour: { type: 'decimal', precision: 18, scale: 4 },
    costPerUnit: { type: 'decimal', precision: 18, scale: 4 },
    flatCostPerRun: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // ─── Maintenance / OEE ──────────────────────────────────────────
    lastMaintenanceAt: { type: 'datetime' },
    nextMaintenanceDueAt: { type: 'datetime' },
    rollingOeePct: { type: 'decimal', precision: 5, scale: 2 },                 // cached for dashboards

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_workstation_state_enum',
      enum: ['active', 'idle', 'in_maintenance', 'broken_down', 'retired'],
      required: true,
      default: 'active',
    },
    isAvailableForScheduling: { type: 'boolean', default: true },

    custodianUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    assetTag: { type: 'string', length: 100 },                                  // links to acc_capital_assets.tagNumber

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['workstationKind'] },
    { columns: ['state', 'isAvailableForScheduling'] },
    { columns: ['warehouseId'] },
    { columns: ['custodianUserId'] },
  ]
}
