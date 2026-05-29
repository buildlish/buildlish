import { BaseModel, Model } from '@buildlish/core'

/**
 * BudgetRevision — immutable snapshot of a Budget + its lines at a
 * moment in time. The current (live) Budget always points at its
 * latest revision via `Budget.currentRevisionId`.
 *
 *   - "Original" plan is revision 1, captured on first approval.
 *   - Each subsequent re-forecast / mid-year revision creates a new
 *     row carrying the FULL planned amounts (not just the deltas) so
 *     reports can compare any two cleanly without reconstruction.
 *   - `parentRevisionId` links the chain; `deltaSummary` (jsonb) stores
 *     the human-readable rationale and totals moved.
 */
@Model({
  tableName: 'acc_budget_revisions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BudgetRevision extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    budgetId: { type: 'uuid', required: true, reference: { table: 'acc_budgets', field: 'id', onDelete: 'CASCADE' } },
    revisionNumber: { type: 'integer', required: true },                        // 1, 2, 3 …
    label: { type: 'string', length: 200 },                                     // "Original FY26", "Q2 Mid-Year Revision"

    revisionKind: {
      type: 'enum',
      enumName: 'acc_budget_revision_kind_enum',
      enum: ['original', 'reforecast', 'reallocation', 'top_up', 'cut', 'correction'],
      required: true,
      default: 'original',
    },

    effectiveDate: { type: 'date', required: true },
    parentRevisionId: { type: 'uuid', reference: { table: 'acc_budget_revisions', field: 'id', onDelete: 'SET NULL' } },

    // ─── Snapshot (full content; never mutated) ─────────────────────
    snapshotLines: { type: 'jsonb' },                                           // [BudgetLine-shaped rows]
    totalPlannedAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Delta vs parent ────────────────────────────────────────────
    deltaSummary: { type: 'jsonb' },                                            // {moved: 12000, added: 3000, cut: 0, rationaleByLine: {...}}

    // ─── Approval ───────────────────────────────────────────────────
    submittedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    state: {
      type: 'enum',
      enumName: 'acc_budget_revision_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'superseded'],
      required: true,
      default: 'draft',
    },

    rationale: { type: 'text' },
    attachments: { type: 'jsonb' },                                             // [{name, url, mime}]
  }

  static indexes = [
    { columns: ['budgetId', 'revisionNumber'] },
    { columns: ['state'] },
    { columns: ['effectiveDate'] },
    { columns: ['parentRevisionId'] },
  ]
}
