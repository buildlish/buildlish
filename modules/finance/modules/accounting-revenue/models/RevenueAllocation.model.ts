import { BaseModel, Model } from '@buildlish/core'

/**
 * RevenueAllocation — captures how a contract's transaction price was
 * split across its performance obligations using standalone selling
 * prices (ASC 606 Step 4). Immutable snapshot per allocation event;
 * re-allocations on modification create new rows linked to the prior.
 */
@Model({
  tableName: 'acc_revenue_allocations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RevenueAllocation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    contractId: { type: 'uuid', required: true, reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'CASCADE' } },
    obligationId: { type: 'uuid', required: true, reference: { table: 'acc_performance_obligations', field: 'id', onDelete: 'CASCADE' } },

    sequence: { type: 'integer', default: 1 },
    allocationKind: {
      type: 'enum',
      enumName: 'acc_revenue_allocation_kind_enum',
      enum: ['initial', 'modification', 'reallocation', 'correction'],
      required: true,
      default: 'initial',
    },
    effectiveDate: { type: 'date', required: true },

    // ─── Inputs ─────────────────────────────────────────────────────
    transactionPriceTotal: { type: 'decimal', precision: 24, scale: 6, required: true },
    sumOfSsp: { type: 'decimal', precision: 24, scale: 6 },                                    // sum of all POs' SSPs
    obligationSsp: { type: 'decimal', precision: 24, scale: 6, required: true },
    discountAllocationKind: {
      type: 'enum',
      enumName: 'acc_revenue_alloc_discount_kind_enum',
      enum: ['proportional', 'specific_obligation', 'none'],
      default: 'proportional',
    },

    // ─── Output ─────────────────────────────────────────────────────
    allocatedAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    discountPortion: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Linkage ────────────────────────────────────────────────────
    supersedesAllocationId: { type: 'uuid', reference: { table: 'acc_revenue_allocations', field: 'id', onDelete: 'SET NULL' } },
    isActive: { type: 'boolean', default: true, required: true },
    rationale: { type: 'text' },
  }

  static indexes = [
    { columns: ['contractId', 'sequence'] },
    { columns: ['obligationId', 'isActive'] },
    { columns: ['effectiveDate'] },
  ]
}
