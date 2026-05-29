import { BaseModel, Model } from '@buildlish/core'

/**
 * LeaseModification — any post-commencement change to a lease that
 * triggers remeasurement: term extension/reduction, scope change,
 * payment change, discount rate change.
 *
 *   - `treatment` captures the IFRS 16 / ASC 842 accounting decision:
 *     separate lease, remeasurement, or modification.
 *   - `cumulativeAdjustmentAmount` is the catch-up posted on
 *     remeasurement date (positive: increase to liability; negative:
 *     decrease).
 */
@Model({
  tableName: 'acc_lease_modifications',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaseModification extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    leaseId: { type: 'uuid', required: true, reference: { table: 'acc_leases', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    modificationKind: {
      type: 'enum',
      enumName: 'acc_lease_modification_kind_enum',
      enum: ['term_extension', 'term_reduction', 'scope_increase', 'scope_decrease', 'payment_change', 'rate_reset', 'cpi_truing', 'reassessment_renewal', 'reassessment_termination', 'full_termination'],
      required: true,
    },

    treatment: {
      type: 'enum',
      enumName: 'acc_lease_modification_treatment_enum',
      enum: ['separate_new_lease', 'remeasurement', 'partial_termination', 'reassessment_only'],
      required: true,
      default: 'remeasurement',
    },

    effectiveDate: { type: 'date', required: true },

    // ─── Changed parameters (only fill the ones that moved) ────────
    newExpiryDate: { type: 'date' },
    newTermMonths: { type: 'integer' },
    newFixedPaymentAmount: { type: 'decimal', precision: 24, scale: 6 },
    newDiscountRatePct: { type: 'decimal', precision: 9, scale: 4 },
    newScopeDescription: { type: 'text' },

    // ─── Catch-up posting ──────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    revisedLeaseLiability: { type: 'decimal', precision: 24, scale: 6 },
    revisedRouCarrying: { type: 'decimal', precision: 24, scale: 6 },
    cumulativeAdjustmentAmount: { type: 'decimal', precision: 24, scale: 6 },
    gainLossOnRemeasurement: { type: 'decimal', precision: 24, scale: 6 },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    newScheduleStartSequence: { type: 'integer' },                                              // schedule rows from this seq onwards belong to this modification

    state: {
      type: 'enum',
      enumName: 'acc_lease_modification_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'applied', 'reversed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    appliedAt: { type: 'datetime' },

    rationale: { type: 'text' },
    documentRefs: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['leaseId', 'sequence'] },
    { columns: ['effectiveDate'] },
    { columns: ['state'] },
    { columns: ['modificationKind'] },
  ]
}
