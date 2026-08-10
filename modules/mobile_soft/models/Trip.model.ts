import { BaseModel, Model } from '@buildlish/core'

/**
 * MsTrip — the "Trips Record" voucher: a salesman's field run to
 * deliver phones and collect cash. It logs the route, expenses (fuel +
 * other) and the amount recovered, which reconciles against the
 * salesman's ledger for the Salesman Recovery report.
 */
@Model({
  tableName: 'mobile_soft_trips',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MsTrip extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    number: { type: 'string', required: true, length: 60, unique: true },
    date: { type: 'date', required: true },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    salesmanId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } }, // salesman = a contact

    vehicleNo: { type: 'string', length: 40 },
    driverName: { type: 'string', length: 160 },
    fromLocation: { type: 'string', length: 200 },
    toLocation: { type: 'string', length: 200 },
    purpose: { type: 'string', length: 300 },

    startTime: { type: 'datetime' },
    endTime: { type: 'datetime' },
    distanceKm: { type: 'decimal', precision: 10, scale: 2, default: '0' },

    fuelCost: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    otherExpense: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    totalExpense: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    collectionAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },

    state: {
      type: 'enum',
      enumName: 'mobile_soft_trip_state_enum',
      enum: ['planned', 'in_progress', 'completed', 'cancelled'],
      required: true,
      default: 'planned',
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['number'], unique: true },
    { columns: ['date'] },
    { columns: ['salesmanId', 'date'] },
    { columns: ['branchId'] },
    { columns: ['state'] },
  ]
}
