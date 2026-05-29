import { BaseModel, Model } from '@buildlish/core'

/**
 * ProvisionMovement — each change in a Provision's balance: addition,
 * utilisation, release, unwind-of-discount, FX revaluation, reclass.
 * Drives the provisions movement note in disclosures.
 */
@Model({
  tableName: 'acc_provision_movements',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProvisionMovement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    provisionId: { type: 'uuid', required: true, reference: { table: 'acc_provisions', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    runId: { type: 'uuid', reference: { table: 'acc_provision_runs', field: 'id', onDelete: 'SET NULL' } },

    movementKind: {
      type: 'enum',
      enumName: 'acc_provision_movement_kind_enum',
      enum: ['addition', 'utilisation', 'release_unused', 'unwind_of_discount', 'fx_revaluation', 'reclassification', 'correction', 'opening_balance', 'business_combination'],
      required: true,
    },
    direction: {
      type: 'enum',
      enumName: 'acc_provision_movement_direction_enum',
      enum: ['increase', 'decrease', 'transfer'],
      required: true,
    },

    movementDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    amountCompany: { type: 'decimal', precision: 24, scale: 6 },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },

    // ─── Context ───────────────────────────────────────────────────
    causingEventModel: { type: 'string', length: 100 },                          // 'hr_leave_taken','acc_invoices'
    causingEventRecordId: { type: 'uuid' },
    rationale: { type: 'text' },

    // ─── Posting ───────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_provision_movement_state_enum',
      enum: ['draft', 'posted', 'reversed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    postedAt: { type: 'datetime' },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['provisionId', 'sequence'] },
    { columns: ['movementDate', 'state'] },
    { columns: ['runId'] },
    { columns: ['causingEventModel', 'causingEventRecordId'] },
  ]
}
