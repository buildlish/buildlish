import { BaseModel, Model } from '@buildlish/core'

/**
 * CycleCount — a planned/ad-hoc physical count of stock. Records the
 * intent, the team, the scope (locations × variants × lots), and the
 * outcome (variances posted as adjustments).
 *
 * Better than ERPNext's `Stock Reconciliation`:
 *   - First-class scope filters (locations, variants, ABC class, lots
 *     expiring soon) so the team can split counts by zone/aisle.
 *   - Tolerance bands per variant — small variances auto-post, large
 *     variances require approval. ERPNext is all-or-nothing.
 *   - Blind-count mode (`hideSystemQty=true`) so the counter doesn't
 *     subconsciously enter the expected number.
 *   - Continuous-count integration (`isPerpetual=true`) — the system
 *     auto-schedules the next count based on ABC class and last-counted
 *     date.
 */
@Model({
  tableName: 'ops_cycle_counts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CycleCount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // CC-2026-00001
    name: { type: 'string', length: 200 },

    countKind: {
      type: 'enum',
      enumName: 'ops_cycle_count_kind_enum',
      enum: ['ad_hoc', 'scheduled', 'abc_rotation', 'expiry_focused', 'audit', 'opening_balance'],
      required: true,
      default: 'ad_hoc',
    },

    // ─── Scope ──────────────────────────────────────────────────────
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    locationIds: { type: 'jsonb' },                                             // [StockLocation ids]
    variantIds: { type: 'jsonb' },                                              // [ProductVariant ids] — null = all
    categoryIds: { type: 'jsonb' },                                             // [ProductCategory ids]
    abcClass: {
      type: 'enum',
      enumName: 'ops_cycle_count_abc_enum',
      enum: ['A', 'B', 'C', 'all'],
      default: 'all',
    },

    // ─── Workflow ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'ops_cycle_count_state_enum',
      enum: ['draft', 'in_progress', 'counted', 'pending_approval', 'posted', 'cancelled'],
      required: true,
      default: 'draft',
    },

    scheduledFor: { type: 'datetime' },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    postedAt: { type: 'datetime' },

    // ─── Team ───────────────────────────────────────────────────────
    teamLeadId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    countedByIds: { type: 'jsonb' },                                            // [user ids]
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Behaviour ──────────────────────────────────────────────────
    hideSystemQty: { type: 'boolean', default: false },                         // blind count
    isPerpetual: { type: 'boolean', default: false },                           // re-schedules itself
    nextScheduledAt: { type: 'datetime' },
    autoPostBelowVariancePct: { type: 'decimal', precision: 5, scale: 2, default: '1.00' },     // ≤1% auto-post

    // ─── Outcome ────────────────────────────────────────────────────
    linesPlanned: { type: 'integer', default: 0 },
    linesCounted: { type: 'integer', default: 0 },
    linesWithVariance: { type: 'integer', default: 0 },
    totalVarianceValue: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    adjustmentStockEntryId: { type: 'uuid', reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['warehouseId', 'state'] },
    { columns: ['scheduledFor'] },
  ]
}
