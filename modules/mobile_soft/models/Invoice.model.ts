import { BaseModel, Model } from '@buildlish/core'

/**
 * MsInvoice — one document type for every stock-moving transaction on
 * the MobiSoft home screen: Sales, Purchase, Sale Return, Purchase
 * Return, Transfer In/Out and Customer Order. `invoiceType` selects the
 * behaviour; `branchId` is the owning shop and `toBranchId` the
 * destination for transfers. Money totals are denormalised so list
 * views and the Sales/Purchase reports never recompute line sums.
 */
@Model({
  tableName: 'mobile_soft_invoices',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class MsInvoice extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    number: { type: 'string', required: true, length: 60, unique: true },   // human doc no.
    invoiceType: {
      type: 'enum',
      enumName: 'mobile_soft_invoice_type_enum',
      enum: ['sale', 'purchase', 'sale_return', 'purchase_return', 'transfer_in', 'transfer_out', 'customer_order'],
      required: true,
      default: 'sale',
    },
    date: { type: 'date', required: true },
    dueDate: { type: 'date' },
    referenceNo: { type: 'string', length: 80 },        // supplier bill no. / PO ref

    // Inherits standard master data: branches (base) + contacts (customer/supplier/salesman).
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    toBranchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } }, // transfers
    partyId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },     // customer or supplier
    salesmanId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    subtotal: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    discountAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    taxAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    shippingAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    total: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    paidAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    dueAmount: { type: 'decimal', precision: 16, scale: 2, default: '0' },
    costTotal: { type: 'decimal', precision: 16, scale: 2, default: '0' },   // sum of line costs — feeds Profit on Sale
    profitTotal: { type: 'decimal', precision: 16, scale: 2, default: '0' },

    paymentMethod: {
      type: 'enum',
      enumName: 'mobile_soft_payment_method_enum',
      enum: ['cash', 'card', 'bank', 'credit', 'mixed', 'wallet'],
      default: 'cash',
    },
    paymentStatus: {
      type: 'enum',
      enumName: 'mobile_soft_payment_status_enum',
      enum: ['unpaid', 'partial', 'paid'],
      default: 'unpaid',
    },
    state: {
      type: 'enum',
      enumName: 'mobile_soft_invoice_state_enum',
      enum: ['draft', 'confirmed', 'delivered', 'completed', 'cancelled'],
      required: true,
      default: 'draft',
    },

    itemCount: { type: 'integer', default: 0 },
    imeiCount: { type: 'integer', default: 0 },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['number'], unique: true },
    { columns: ['invoiceType', 'date'] },
    { columns: ['branchId', 'date'] },
    { columns: ['partyId'] },
    { columns: ['salesmanId'] },
    { columns: ['state', 'paymentStatus'] },
  ]
}
