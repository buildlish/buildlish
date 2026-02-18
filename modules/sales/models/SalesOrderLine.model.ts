import { BaseModel, Model, ModelRegistry } from '@tedred/core'

@Model({
  tableName: 'sales_order_lines',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class SalesOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    orderId: { type: 'uuid', required: true, reference: { table: 'sales_orders', field: 'id', onDelete: 'CASCADE' } },

    // Product info
    sequence: { type: 'integer', default: 10 },
    productName: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Quantity & pricing
    quantity: { type: 'decimal', precision: 15, scale: 4, default: 1 },
    deliveredQuantity: { type: 'decimal', precision: 15, scale: 4, default: 0 },
    invoicedQuantity: { type: 'decimal', precision: 15, scale: 4, default: 0 },
    unitOfMeasure: { type: 'string', length: 50 },
    unitPrice: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    discount: { type: 'decimal', precision: 5, scale: 2, default: 0 },
    taxRate: { type: 'decimal', precision: 5, scale: 2, default: 0 },

    // Computed amounts
    subtotal: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    taxAmount: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    total: { type: 'decimal', precision: 15, scale: 2, default: 0 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['orderId'] },
    { columns: ['sequence'] },
  ]

  static relations = {
    order: { type: 'belongsTo', model: 'SalesOrder', foreignKey: 'orderId' },
  }

  /** Compute line amounts from quantity, unitPrice, discount, taxRate */
  static computeAmounts(data: any): any {
    const qty = parseFloat(data.quantity) || 0
    const price = parseFloat(data.unitPrice) || 0
    const discount = parseFloat(data.discount) || 0
    const taxRate = parseFloat(data.taxRate) || 0

    const subtotal = qty * price * (1 - discount / 100)
    const taxAmount = subtotal * (taxRate / 100)
    const total = subtotal + taxAmount

    return {
      ...data,
      subtotal: Math.round(subtotal * 100) / 100,
      taxAmount: Math.round(taxAmount * 100) / 100,
      total: Math.round(total * 100) / 100,
    }
  }

  /** Recalculate parent order totals from all its lines using model layer */
  static async updateParentTotals(orderId: string): Promise<void> {
    if (!orderId) return
    try {
      // Use ModelRegistry to get the decorated model (avoids decorator class mismatch)
      const LineModel = ModelRegistry.get('sales_order_lines')
      console.log('[updateParentTotals] orderId:', orderId, 'LineModel found:', !!LineModel)
      if (!LineModel) return
      const lines = await LineModel.findAll<any>({ where: { orderid: orderId } })
      console.log('[updateParentTotals] lines found:', lines.length, lines.map((l: any) => ({ subtotal: l.subtotal, taxAmount: l.taxAmount, total: l.total })))

      // Aggregate totals
      let untaxedAmount = 0
      let taxAmount = 0
      let totalAmount = 0
      for (const line of lines) {
        untaxedAmount += parseFloat(line.subtotal) || 0
        taxAmount += parseFloat(line.taxAmount) || 0
        totalAmount += parseFloat(line.total) || 0
      }

      // Update parent via ModelRegistry (avoids circular import)
      const OrderModel = ModelRegistry.get('sales_orders')
      if (OrderModel) {
        await OrderModel.update(orderId, {
          untaxedAmount: Math.round(untaxedAmount * 100) / 100,
          taxAmount: Math.round(taxAmount * 100) / 100,
          totalAmount: Math.round(totalAmount * 100) / 100,
        })
      }
    } catch (error) {
      console.error('Failed to update parent order totals:', error)
    }
  }

  static async create<T>(data: Partial<T>): Promise<T> {
    console.log('[SalesOrderLine.create] called with orderId:', (data as any).orderId)
    const computed = SalesOrderLine.computeAmounts(data)
    const result = await super.create<T>(computed)
    console.log('[SalesOrderLine.create] result orderId:', (result as any).orderId)
    await SalesOrderLine.updateParentTotals((result as any).orderId || (data as any).orderId)
    return result
  }

  static async update<T>(id: string, data: Partial<T>): Promise<T | null> {
    const computed = SalesOrderLine.computeAmounts(data)
    const result = await super.update<T>(id, computed)
    if (result) {
      await SalesOrderLine.updateParentTotals((result as any).orderId || (data as any).orderId)
    }
    return result
  }

  static async delete(id: string, force = false): Promise<boolean> {
    const LineModel = ModelRegistry.get('sales_order_lines')
    const record = LineModel ? await LineModel.findById<any>(id) : null
    const orderId = record?.orderId
    const deleted = await super.delete(id, force)
    if (deleted && orderId) {
      await SalesOrderLine.updateParentTotals(orderId)
    }
    return deleted
  }
}
