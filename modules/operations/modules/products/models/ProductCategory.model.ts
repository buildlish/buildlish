import { BaseModel, Model } from '@buildlish/core'

/**
 * Hierarchical product category. Drives:
 *   - which kanban/list view the inventory module renders
 *     (cars get a chassis-card view; books get a cover-grid)
 *   - default accounting accounts (income / COGS / inventory)
 *   - default tax codes
 *   - default product type
 */
@Model({
  tableName: 'ops_product_categories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },

    parentId: {
      type: 'uuid',
      reference: { table: 'ops_product_categories', field: 'id', onDelete: 'SET NULL' },
    },

    // Materialised path for fast subtree queries (e.g. "/vehicles/cars/sedans/").
    // Maintained by the model hook on save.
    parentPath: { type: 'string', length: 500 },
    sequence: { type: 'integer', default: 10 },

    // View overrides — when set, the inventory & catalog UIs render the
    // category-specific view instead of the generic one. This is how we
    // get a car-specific stock kanban with chassis #, VIN, mileage, color.
    listViewId: { type: 'string', length: 100 },
    kanbanViewId: { type: 'string', length: 100 },
    stockViewId: { type: 'string', length: 100 },

    // Default product configuration applied to new products in this category
    defaultTypeId: { type: 'uuid', reference: { table: 'ops_product_types', field: 'id', onDelete: 'SET NULL' } },
    defaultTrackingType: {
      type: 'enum',
      enumName: 'ops_default_tracking_enum',
      enum: ['none', 'lot', 'serial', 'chassis', 'imei'],
      default: 'none',
    },
    defaultCostingMethod: {
      type: 'enum',
      enumName: 'ops_default_costing_enum',
      enum: ['standard', 'average', 'fifo', 'lifo', 'per_lot', 'per_serial', 'slv'],
      default: 'average',
    },

    // Accounting defaults (filled in once accounting module is installed)
    incomeAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    expenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    inventoryAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    cogsAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    stockValuationAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },

    // Default tax (multi-tax via jsonb array of tax ids)
    salesTaxes: { type: 'jsonb' },
    purchaseTaxes: { type: 'jsonb' },

    icon: { type: 'string', length: 100 },
    color: { type: 'string', length: 20 },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['parentPath'] },
    { columns: ['isActive'] },
  ]
}
