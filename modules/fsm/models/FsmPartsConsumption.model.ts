import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmPartsConsumption — parts/inventory used on a work order. Each row
 * triggers a StockMove and may post a COGS journal entry.
 */
@Model({ tableName: 'fsm_parts_consumption', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class FsmPartsConsumption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    workOrderId: { type: 'uuid', required: true, reference: { table: 'fsm_work_orders', field: 'id', onDelete: 'CASCADE' } },
    visitId: { type: 'uuid', reference: { table: 'fsm_service_visits', field: 'id', onDelete: 'SET NULL' } },
    sequence: { type: 'integer', default: 1 },
    variantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    serialNumber: { type: 'string', length: 100 },
    lotId: { type: 'uuid', reference: { table: 'ops_stock_lots', field: 'id', onDelete: 'SET NULL' } },
    quantity: { type: 'decimal', precision: 18, scale: 4, required: true },
    uomCode: { type: 'string', length: 20 },
    sourceLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    consumedFromVan: { type: 'boolean', default: true },
    unitCost: { type: 'decimal', precision: 18, scale: 6 },
    totalCost: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },
    stockMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum', enumName: 'fsm_parts_consumption_state_enum',
      enum: ['pending', 'consumed', 'returned_unused', 'posted', 'cancelled'],
      default: 'pending', required: true,
    },
    consumedAt: { type: 'datetime' },
    consumedByTechnicianId: { type: 'uuid', reference: { table: 'fsm_technicians', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['workOrderId', 'sequence'] },
    { columns: ['visitId'] },
    { columns: ['variantId'] },
    { columns: ['state'] },
  ]
}
