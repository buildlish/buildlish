import { BaseModel, Model } from '@buildlish/core'

/**
 * Invoice Line — one row per billable item.
 *
 * Each line carries the analytic dims that flow into JournalLine on
 * posting, so revenue/expense breakdowns per project/department/campaign
 * are accurate without manual entry. Tax is stored as a jsonb array of
 * tax ids; the engine computes per-tax breakdowns at post time and
 * writes the result into `taxAmount` (snapshot — won't recalc later).
 */
@Model({
  tableName: 'acc_invoice_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class InvoiceLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    invoiceId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },

    lineType: {
      type: 'enum',
      enumName: 'acc_invoice_line_type_enum',
      enum: ['product', 'service', 'note', 'section', 'discount', 'shipping', 'rounding', 'tax_only'],
      default: 'product',
    },

    // ── What ────────────────────────────────────────────────────────
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },                                            // FK to ops_product_variants when installed
    productCategoryId: { type: 'uuid', reference: { table: 'ops_product_categories', field: 'id', onDelete: 'SET NULL' } },                                    // narrows AccountPurpose resolution
    description: { type: 'text' },

    // Per-line account override — wins over purpose resolution
    accountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    accountPurpose: { type: 'string', length: 60 },                         // 'sales_revenue' / 'cogs' / etc.
    accountPurposeId: { type: 'uuid', reference: { table: 'acc_account_purposes', field: 'id', onDelete: 'SET NULL' } },

    // ── Quantity / UoM ─────────────────────────────────────────────
    qty: { type: 'decimal', precision: 18, scale: 4, default: '1', required: true },
    uomCode: { type: 'string', length: 20 },

    // ── Pricing ────────────────────────────────────────────────────
    uomId: { type: 'uuid', reference: { table: 'uoms', field: 'id', onDelete: 'SET NULL' } },

    unitPrice: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    discountPercent: { type: 'decimal', precision: 6, scale: 3, default: '0' },
    discountAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ── Tax ────────────────────────────────────────────────────────
    taxIds: { type: 'jsonb' },                                              // [taxId, ...] — group expanded at post time
    taxAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    taxBreakdown: { type: 'jsonb' },                                        // [{taxId, base, amount}] snapshot

    // ── Totals (computed) ──────────────────────────────────────────
    untaxedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ── Margin (for COGS-aware items) ──────────────────────────────
    unitCost: { type: 'decimal', precision: 24, scale: 6 },
    marginAmount: { type: 'decimal', precision: 24, scale: 6 },
    marginPercent: { type: 'decimal', precision: 6, scale: 3 },

    // ── Analytic distribution ──────────────────────────────────────
    // Default: single bucket via projectId/departmentId/etc.
    // Advanced: `analyticDistribution` jsonb splits the line %-wise across
    // multiple analytic accounts (Odoo's analyticDistribution pattern).
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    analyticDistribution: { type: 'jsonb' },                                // [{analyticAccountId, percent}]
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },

    // ── Linkage (3-way matching, deferred revenue) ─────────────────
    purchaseOrderLineId: { type: 'uuid', reference: { table: 'ops_purchase_order_lines', field: 'id', onDelete: 'SET NULL' } },
    salesOrderLineId: { type: 'uuid', reference: { table: 'ops_sales_order_lines', field: 'id', onDelete: 'SET NULL' } },
    receiptMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },

    // Revenue / expense scheduling
    recognitionScheduleId: { type: 'uuid' },                                // FK to RevenueRecognition (Phase 2)
    deferredFrom: { type: 'date' },
    deferredTo: { type: 'date' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['invoiceId'] },
    { columns: ['invoiceId', 'sequence'] },
    { columns: ['variantId'] },
    { columns: ['purchaseOrderLineId'] },
    { columns: ['salesOrderLineId'] },
    { columns: ['accountId'] },
  ]
}
