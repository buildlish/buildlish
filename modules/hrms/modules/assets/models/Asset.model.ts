import { BaseModel, Model } from '@buildlish/core'

/**
 * Asset — a specific item in the asset register: serial number,
 * model, purchase info, current holder, condition. Also used for
 * digital assets (SSO seat, license) with `isDigital=true` and the
 * physical fields left null.
 */
@Model({
  tableName: 'hr_assets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A specific asset (physical or digital) in the register with serial, model, condition, current holder.',
    module: 'hrms.assets',
    nameField: 'code',
    summaryFields: ['code', 'assetCategoryId', 'manufacturer', 'model', 'serialNumber', 'currentEmployeeId', 'state'],
  },
})
export class Asset extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    assetTag: { type: 'string', length: 100, help: 'Physical sticker / barcode.' },
    assetCategoryId: { type: 'uuid', required: true, reference: { table: 'hr_asset_categories', field: 'id', onDelete: 'RESTRICT' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },

    // Physical identity
    manufacturer: { type: 'string', length: 200 },
    model: { type: 'string', length: 200 },
    serialNumber: { type: 'string', length: 200 },
    imei: { type: 'string', length: 30 },
    macAddress: { type: 'string', length: 30 },
    hardwareUuid: { type: 'string', length: 200 },
    color: { type: 'string', length: 40 },
    year: { type: 'integer' },
    generation: { type: 'string', length: 60 },
    specSummary: { type: 'text' },
    specs: { type: 'jsonb' },

    // Digital identity
    licenseKey: { type: 'string', length: 300 },
    licenseSeatCount: { type: 'integer' },
    externalReference: { type: 'string', length: 300 },
    externalSystemCode: { type: 'string', length: 100 },

    // Financial
    purchasedAt: { type: 'date' },
    purchasedFromVendor: { type: 'string', length: 200 },
    purchaseAmount: { type: 'decimal', precision: 18, scale: 2 },
    purchaseCurrency: { type: 'string', length: 10 },
    poReference: { type: 'string', length: 100 },
    invoiceReference: { type: 'string', length: 100 },
    warrantyEndsOn: { type: 'date' },
    warrantyContact: { type: 'string', length: 200 },
    depreciationBookValue: { type: 'decimal', precision: 18, scale: 2 },

    // Current holder
    currentEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    currentAssignmentId: { type: 'uuid', reference: { table: 'hr_asset_assignments', field: 'id', onDelete: 'SET NULL' } },

    // Condition
    condition: {
      type: 'enum',
      enumName: 'hr_asset_condition_enum',
      enum: ['new', 'excellent', 'good', 'fair', 'poor', 'damaged', 'requires_repair'],
      default: 'new',
    },
    location: { type: 'string', length: 200 },
    photoUrl: { type: 'string', length: 500 },

    // Lifecycle
    firstAssignedAt: { type: 'datetime' },
    lastReturnedAt: { type: 'datetime' },
    lastRefreshedAt: { type: 'datetime' },
    nextRefreshDueOn: { type: 'date' },
    aiRefreshRecommendedAt: { type: 'datetime' },

    isLost: { type: 'boolean', default: false },
    isStolen: { type: 'boolean', default: false },
    isWrittenOff: { type: 'boolean', default: false },
    writtenOffAt: { type: 'datetime' },
    writtenOffReason: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_asset_state_enum',
      enum: ['available', 'assigned', 'in_transit', 'in_repair', 'in_storage', 'reserved', 'retired', 'lost', 'stolen', 'written_off'],
      default: 'available',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['serialNumber'] },
    { columns: ['assetCategoryId'] },
    { columns: ['currentEmployeeId'] },
    { columns: ['state'] },
    { columns: ['branchId'] },
  ]
}
