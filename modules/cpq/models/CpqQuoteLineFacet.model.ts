import { BaseModel, Model } from '@buildlish/core'

/**
 * CpqQuoteLineFacet — facet attached 1:1 to an `ops_sales_order_lines`
 * row that came out of a configurator. Captures the answers the seller
 * picked, the resolved bundle items, the discount/margin snapshot, and
 * the approval state — so the line can be re-opened and re-configured
 * without losing context. The line itself stays canonical.
 */
@Model({ tableName: 'cpq_quote_line_facets', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class CpqQuoteLineFacet extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    salesOrderLineId: { type: 'uuid', required: true, unique: true, reference: { table: 'ops_sales_order_lines', field: 'id', onDelete: 'CASCADE' } },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'CASCADE' } },
    configuratorId: { type: 'uuid', required: true, reference: { table: 'cpq_configurators', field: 'id', onDelete: 'RESTRICT' } },
    configuratorVersion: { type: 'integer' },
    selectionsJson: { type: 'jsonb' },
    derivedVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    bundledLineIdsJson: { type: 'jsonb' },
    listPrice: { type: 'decimal', precision: 18, scale: 4 },
    netPrice: { type: 'decimal', precision: 18, scale: 4 },
    totalDiscountPct: { type: 'decimal', precision: 5, scale: 2 },
    totalDiscountAmount: { type: 'decimal', precision: 18, scale: 4 },
    estimatedUnitCost: { type: 'decimal', precision: 18, scale: 4 },
    estimatedMarginPct: { type: 'decimal', precision: 5, scale: 2 },
    estimatedMarginAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    triggeredApprovalRuleIdsJson: { type: 'jsonb' },
    approvalState: {
      type: 'enum', enumName: 'cpq_quote_line_approval_state_enum',
      enum: ['not_required', 'pending', 'in_review', 'approved', 'rejected', 'expired'],
      default: 'not_required',
    },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },
    approvalJustification: { type: 'text' },
    sellerNotes: { type: 'text' },
    customerNotes: { type: 'text' },
    locked: { type: 'boolean', default: false },
    locale: { type: 'string', length: 10 },
    rawComputeLogJson: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['salesOrderLineId'], unique: true },
    { columns: ['salesOrderId'] },
    { columns: ['configuratorId'] },
    { columns: ['approvalState'] },
  ]
}
