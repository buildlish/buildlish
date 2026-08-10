import { BaseModel, Model } from '@buildlish/core'

/**
 * RentInstanceFacet — rental-only attributes attached 1:1 to an
 * `ops_product_instances` row. The instance itself already owns
 * VIN/chassis/IMEI/serial, current location, condition, photos,
 * acquisition cost. This facet carries the *rental operational state*
 * (available / reserved / out / awaiting_cleaning / damaged_offline),
 * home branch, fuel/meter at ready, insurance, and lifetime stats.
 */
@Model({ tableName: 'rent_instance_facets', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class RentInstanceFacet extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    productInstanceId: { type: 'uuid', required: true, unique: true, reference: { table: 'ops_product_instances', field: 'id', onDelete: 'CASCADE' } },
    rentalState: {
      type: 'enum', enumName: 'rent_instance_facet_state_enum',
      enum: ['available', 'reserved', 'out_for_rent', 'awaiting_cleaning', 'in_maintenance', 'damaged_offline', 'lost', 'retired'],
      required: true, default: 'available',
    },
    homeBranchName: { type: 'string', length: 200 },
    alias: { type: 'string', length: 100 },
    fuelLevelPctAtReady: { type: 'decimal', precision: 5, scale: 2 },
    meterAtReady: { type: 'decimal', precision: 18, scale: 4 },
    meterUnit: { type: 'string', length: 30 },
    insurancePolicyNumber: { type: 'string', length: 200 },
    insuranceExpiresAt: { type: 'date' },
    nextInspectionDueDate: { type: 'date' },
    maintEquipmentId: { type: 'uuid', reference: { table: 'maint_equipment', field: 'id', onDelete: 'SET NULL' } },
    currentOrderLineId: { type: 'uuid', reference: { table: 'rent_order_lines', field: 'id', onDelete: 'SET NULL' } },
    timesRented: { type: 'integer', default: 0 },
    revenueLifetime: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    isPublishedToPortal: { type: 'boolean', default: true },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['productInstanceId'], unique: true },
    { columns: ['rentalState', 'homeBranchName'] },
    { columns: ['currentOrderLineId'] },
  ]
}
