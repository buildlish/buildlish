import { BaseModel, Model } from '@buildlish/core'

/**
 * Quality Plan — the master inspection spec for an item, vendor,
 * process, or operation. References reusable QualityCheckpoint rows
 * via `checkpoints` (snapshot of the plan when an inspection is born).
 *
 * Trigger types (when to run): `inspectionType` controls when an
 * inspection is auto-generated:
 *   - on_receipt   → at goods-receipt time
 *   - in_process   → mid-production
 *   - final        → before shipment
 *   - on_return    → on RMA receipt
 *   - vendor_audit → scheduled vendor visit
 *   - shelf_life   → periodic re-check of aged stock
 */
@Model({
  tableName: 'ops_quality_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class QualityPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },
    version: { type: 'string', length: 30, default: '1.0' },                 // revisable spec doc

    // What this plan applies to (any subset)
    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    productCategoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'SET NULL' } },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    processCode: { type: 'string', length: 100 },                            // e.g. 'cnc_milling', 'sterile_fill'

    // When to inspect
    inspectionType: {
      type: 'enum',
      enumName: 'ops_quality_plan_inspection_type_enum',
      enum: ['on_receipt', 'in_process', 'final', 'on_return', 'periodic', 'vendor_audit', 'shelf_life', 'first_article'],
      default: 'on_receipt',
    },
    inspectionFrequency: {
      type: 'enum',
      enumName: 'ops_quality_plan_inspection_frequency_enum',
      enum: ['every_lot', 'sampled', 'periodic', 'on_demand'],
      default: 'every_lot',
    },
    samplingRule: { type: 'string', length: 200 },                           // 'AQL II 1.5' or '1 in N'

    // Plan contents — array of { checkpointId, sequence, required, overrides }
    checkpoints: { type: 'jsonb' },
    checkpointCount: { type: 'integer', default: 0 },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_quality_plan_state_enum',
      enum: ['draft', 'approved', 'active', 'obsolete', 'archived'],
      default: 'draft',
      required: true,
    },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },

    // Compliance / linked standards
    standards: { type: 'jsonb' },                                            // ['ISO9001', 'GMP', 'FDA-21CFR-211']
    documentUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['productTemplateId'] },
    { columns: ['productCategoryId'] },
    { columns: ['vendorId'] },
    { columns: ['inspectionType'] },
    { columns: ['state'] },
  ]
}
