import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'sales_orders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class SalesOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Order info
    name: { type: 'string', required: true, length: 100 },
    reference: { type: 'string', length: 100 },

    // Customer
    customerId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id', onDelete: 'RESTRICT' } },
    contactName: { type: 'string', length: 200 },
    contactEmail: { type: 'email' },
    contactPhone: { type: 'phone' },

    // Dates
    orderDate: { type: 'date' },
    commitmentDate: { type: 'date' },

    // Assignment
    salespersonId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    teamId: { type: 'uuid', reference: { table: 'sales_teams', field: 'id', onDelete: 'SET NULL' } },

    // Amounts
    untaxedAmount: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    taxAmount: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    totalAmount: { type: 'decimal', precision: 15, scale: 2, default: 0 },

    // Currency
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Status
    status: {
      type: 'enum',
      enumName: 'sales_order_status_enum',
      enum: ['draft', 'confirmed', 'in_progress', 'done', 'cancelled'],
      default: 'draft'
    },

    // Invoice & delivery status
    invoiceStatus: {
      type: 'enum',
      enumName: 'sales_order_invoice_status_enum',
      enum: ['nothing', 'to_invoice', 'invoiced'],
      default: 'nothing'
    },
    deliveryStatus: {
      type: 'enum',
      enumName: 'sales_order_delivery_status_enum',
      enum: ['nothing', 'pending', 'partial', 'delivered'],
      default: 'nothing'
    },

    // Priority
    priority: {
      type: 'enum',
      enumName: 'sales_order_priority_enum',
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium'
    },

    // Source quotation
    quotationId: { type: 'uuid', reference: { table: 'sales_quotations', field: 'id', onDelete: 'SET NULL' } },

    // Payment & delivery terms
    paymentTerms: { type: 'string', length: 200 },
    deliveryTerms: { type: 'string', length: 200 },

    // Shipping address
    shippingStreet: { type: 'string', length: 200 },
    shippingCity: { type: 'string', length: 100 },
    shippingState: { type: 'string', length: 100 },
    shippingZip: { type: 'string', length: 20 },
    shippingCountry: { type: 'string', length: 100 },

    // Notes
    notes: { type: 'text' },
    internalNotes: { type: 'text' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['name'] },
    { columns: ['customerId'] },
    { columns: ['salespersonId'] },
    { columns: ['teamId'] },
    { columns: ['status'] },
    { columns: ['orderDate'] },
    { columns: ['invoiceStatus'] },
    { columns: ['deliveryStatus'] },
    { columns: ['quotationId'] },
  ]

  static relations = {
    customer: { type: 'belongsTo', model: 'Company', foreignKey: 'customerId' },
    salesperson: { type: 'belongsTo', model: 'User', foreignKey: 'salespersonId' },
    team: { type: 'belongsTo', model: 'SalesTeam', foreignKey: 'teamId' },
    currency: { type: 'belongsTo', model: 'Currency', foreignKey: 'currencyId' },
    quotation: { type: 'belongsTo', model: 'SalesQuotation', foreignKey: 'quotationId' },
    lines: { type: 'hasMany', model: 'SalesOrderLine', foreignKey: 'orderId' },
  }
}
