import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmWorkOrderLine — one billable line on a work order: labor hours, a
 * part installed, a travel charge, a one-off fee.
 */
@Model({ tableName: 'fsm_work_order_lines', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class FsmWorkOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    workOrderId: { type: 'uuid', required: true, reference: { table: 'fsm_work_orders', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    lineKind: { type: 'enum', enumName: 'fsm_wol_kind_enum', enum: ['labor', 'part', 'travel', 'expense', 'fee', 'discount'], required: true },
    description: { type: 'string', length: 300 },
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    quantity: { type: 'decimal', precision: 18, scale: 4, default: '1' },
    uomCode: { type: 'string', length: 20 },
    unitPrice: { type: 'decimal', precision: 18, scale: 6 },
    discountPct: { type: 'decimal', precision: 5, scale: 2 },
    taxIds: { type: 'jsonb' },
    lineTotal: { type: 'decimal', precision: 24, scale: 6 },
    taxAmount: { type: 'decimal', precision: 24, scale: 6 },
    technicianId: { type: 'uuid', reference: { table: 'fsm_technicians', field: 'id', onDelete: 'SET NULL' } },
    laborStartedAt: { type: 'datetime' },
    laborEndedAt: { type: 'datetime' },
    consumptionId: { type: 'uuid', reference: { table: 'fsm_parts_consumption', field: 'id', onDelete: 'SET NULL' } },
    state: { type: 'enum', enumName: 'fsm_wol_state_enum', enum: ['pending', 'in_progress', 'completed', 'cancelled'], default: 'pending' },
  }
  static indexes = [
    { columns: ['workOrderId', 'sequence'] },
    { columns: ['lineKind'] },
    { columns: ['technicianId'] },
  ]
}
