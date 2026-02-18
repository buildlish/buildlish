import { BaseModel, Model, ModelRegistry } from '@tedred/core'

@Model({
  tableName: 'sales_quotation_lines',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class SalesQuotationLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    quotationId: { type: 'uuid', required: true, reference: { table: 'sales_quotations', field: 'id', onDelete: 'CASCADE' } },

    // Product info
    sequence: { type: 'integer', default: 10 },
    productName: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Quantity & pricing
    quantity: { type: 'decimal', precision: 15, scale: 4, default: 1 },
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
    { columns: ['quotationId'] },
    { columns: ['sequence'] },
  ]

  static relations = {
    quotation: { type: 'belongsTo', model: 'SalesQuotation', foreignKey: 'quotationId' },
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

  /** Recalculate parent quotation totals from all its lines using model layer */
  static async updateParentTotals(quotationId: string): Promise<void> {
    if (!quotationId) return
    try {
      // Use ModelRegistry to get the decorated model (avoids decorator class mismatch)
      const LineModel = ModelRegistry.get('sales_quotation_lines')
      if (!LineModel) return
      const lines = await LineModel.findAll<any>({ where: { quotationid: quotationId } })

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
      const QuotationModel = ModelRegistry.get('sales_quotations')
      if (QuotationModel) {
        await QuotationModel.update(quotationId, {
          untaxedAmount: Math.round(untaxedAmount * 100) / 100,
          taxAmount: Math.round(taxAmount * 100) / 100,
          totalAmount: Math.round(totalAmount * 100) / 100,
        })
      }
    } catch (error) {
      console.error('Failed to update parent quotation totals:', error)
    }
  }

  static async create<T>(data: Partial<T>): Promise<T> {
    const computed = SalesQuotationLine.computeAmounts(data)
    const result = await super.create<T>(computed)
    await SalesQuotationLine.updateParentTotals((result as any).quotationId || (data as any).quotationId)
    return result
  }

  static async update<T>(id: string, data: Partial<T>): Promise<T | null> {
    const computed = SalesQuotationLine.computeAmounts(data)
    const result = await super.update<T>(id, computed)
    if (result) {
      await SalesQuotationLine.updateParentTotals((result as any).quotationId || (data as any).quotationId)
    }
    return result
  }

  static async delete(id: string, force = false): Promise<boolean> {
    const LineModel = ModelRegistry.get('sales_quotation_lines')
    const record = LineModel ? await LineModel.findById<any>(id) : null
    const quotationId = record?.quotationId
    const deleted = await super.delete(id, force)
    if (deleted && quotationId) {
      await SalesQuotationLine.updateParentTotals(quotationId)
    }
    return deleted
  }
}
