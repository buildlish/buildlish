import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxReturnAdjustment — explicit, audited adjustments to a return:
 * bad-debt relief, prior-period correction, manual reclassification,
 * late entries discovered after lock. Posts to a return-specific
 * journal entry so the GL stays the source of truth.
 */
@Model({
  tableName: 'acc_tax_return_adjustments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TaxReturnAdjustment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    returnId: { type: 'uuid', required: true, reference: { table: 'acc_tax_returns', field: 'id', onDelete: 'CASCADE' } },
    boxCode: { type: 'string', length: 60 },                                                      // which box the adjustment affects

    adjustmentKind: {
      type: 'enum',
      enumName: 'acc_tax_return_adjustment_kind_enum',
      enum: ['bad_debt_relief', 'prior_period_correction', 'reclassification', 'late_entry', 'authority_correction', 'rounding', 'manual_other'],
      required: true,
    },
    direction: {
      type: 'enum',
      enumName: 'acc_tax_return_adjustment_direction_enum',
      enum: ['increase', 'decrease'],
      required: true,
    },

    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    taxImpact: { type: 'decimal', precision: 24, scale: 6 },

    relatedInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    relatedJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },

    // ─── Approval ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_tax_return_adjustment_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'rejected', 'applied', 'reversed'],
      required: true,
      default: 'draft',
    },
    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },

    rationale: { type: 'text' },
    documentRefs: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['returnId', 'state'] },
    { columns: ['adjustmentKind'] },
    { columns: ['boxCode'] },
    { columns: ['relatedInvoiceId'] },
  ]
}
