import { BaseModel, Model } from '@buildlish/core'

/**
 * PerformanceObligation — a *distinct* good/service in a contract:
 * "the SaaS subscription", "professional services hours", "the laptop",
 * "training credits". One contract holds 1..N obligations.
 *
 *   - `recognitionPattern` declares the timing: point-in-time when the
 *     good transfers; over time for services; milestone for projects;
 *     usage for metered.
 *   - `ssp` (standalone selling price) drives transaction-price
 *     allocation. We compute the allocation at contract creation; saved
 *     in RevenueAllocation for traceability.
 */
@Model({
  tableName: 'acc_performance_obligations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PerformanceObligation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    contractId: { type: 'uuid', required: true, reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'SET NULL' } },
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },

    obligationKind: {
      type: 'enum',
      enumName: 'acc_po_kind_enum',
      enum: ['license', 'subscription', 'professional_services', 'training', 'support', 'hardware', 'consumable', 'usage_credit', 'custom'],
      required: true,
      default: 'subscription',
    },

    // ─── Recognition pattern ────────────────────────────────────────
    recognitionPattern: {
      type: 'enum',
      enumName: 'acc_po_recognition_pattern_enum',
      enum: ['point_in_time', 'over_time_ratable', 'over_time_input', 'over_time_output', 'milestone', 'usage_based', 'percent_complete', 'right_to_invoice'],
      required: true,
      default: 'over_time_ratable',
    },

    // ─── Pricing ────────────────────────────────────────────────────
    quantity: { type: 'decimal', precision: 18, scale: 4, default: '1' },
    standaloneSellingPrice: { type: 'decimal', precision: 24, scale: 6 },
    standaloneSellingPriceSource: {
      type: 'enum',
      enumName: 'acc_po_ssp_source_enum',
      enum: ['observable', 'adjusted_market', 'expected_cost_plus_margin', 'residual', 'manual'],
      default: 'manual',
    },
    contractedAmount: { type: 'decimal', precision: 24, scale: 6 },
    allocatedAmount: { type: 'decimal', precision: 24, scale: 6 },                             // result of RevenueAllocation

    // ─── Period ─────────────────────────────────────────────────────
    serviceStartDate: { type: 'date' },
    serviceEndDate: { type: 'date' },
    durationMonths: { type: 'integer' },

    // ─── Recognition state ──────────────────────────────────────────
    recognizedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    deferredAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    state: {
      type: 'enum',
      enumName: 'acc_po_state_enum',
      enum: ['pending', 'in_progress', 'completed', 'paused', 'cancelled', 'modified'],
      required: true,
      default: 'pending',
    },
    completedAt: { type: 'datetime' },

    // ─── GL (per-obligation override) ───────────────────────────────
    revenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    deferredRevenueAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Multi-dim (for revenue dashboards) ─────────────────────────
    salespersonId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    productCategoryCode: { type: 'string', length: 60 },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['contractId', 'sequence'] },
    { columns: ['state'] },
    { columns: ['recognitionPattern'] },
    { columns: ['serviceStartDate', 'serviceEndDate'] },
    { columns: ['productCategoryCode'] },
  ]
}
