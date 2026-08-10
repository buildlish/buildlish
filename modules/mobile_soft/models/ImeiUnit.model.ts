import { BaseModel, Model } from '@buildlish/core'

/**
 * MsImeiUnit — the heart of the system. One row per physical handset,
 * identified by its IMEI. It is created when a phone is purchased
 * ("Add IMEI to Purchase Invoice"), walks through `status` as it is
 * sold, returned or transferred, and carries both its purchase cost and
 * final sale price so "Profit on Sale" is a per-unit fact, not an
 * estimate. Every IMEI-centric report — IMEI Search, IMEI Wise Item
 * Stock, IMEI Stock Check — reads this table.
 */
@Model({
  tableName: 'mobile_soft_imei_units',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MsImeiUnit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    imei: { type: 'string', required: true, length: 40, unique: true },
    imei2: { type: 'string', length: 40 },                   // dual-SIM second IMEI
    serialNumber: { type: 'string', length: 80 },
    color: { type: 'string', length: 60 },
    condition: {
      type: 'enum',
      enumName: 'mobile_soft_imei_condition_enum',
      enum: ['new', 'used', 'refurbished', 'faulty'],
      default: 'new',
    },

    // Inherits the standard catalog + master data instead of duplicating:
    //   productId → products (module `products`), branchId → branches (base),
    //   supplier/customer → contacts (module `contacts`).
    productId: { type: 'uuid', required: true, reference: { table: 'products', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },

    status: {
      type: 'enum',
      enumName: 'mobile_soft_imei_status_enum',
      enum: ['in_stock', 'reserved', 'sold', 'returned_by_customer', 'returned_to_supplier', 'in_transit', 'transferred_out', 'damaged', 'lost'],
      required: true,
      default: 'in_stock',
    },

    purchaseCost: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    salePrice: { type: 'decimal', precision: 16, scale: 2, default: '0' },

    supplierId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    purchaseInvoiceId: { type: 'uuid', reference: { table: 'mobile_soft_invoices', field: 'id', onDelete: 'SET NULL' } },
    saleInvoiceId: { type: 'uuid', reference: { table: 'mobile_soft_invoices', field: 'id', onDelete: 'SET NULL' } },

    warrantyMonths: { type: 'integer', default: 0 },
    purchaseDate: { type: 'date' },
    saleDate: { type: 'date' },
    warrantyExpiresAt: { type: 'date' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['imei'], unique: true },
    { columns: ['status', 'branchId'] },
    { columns: ['productId', 'status'] },
    { columns: ['saleInvoiceId'] },
    { columns: ['purchaseInvoiceId'] },
    { columns: ['serialNumber'] },
  ]
}
