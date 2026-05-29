import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtModification — any post-signing change to an instrument:
 * extension, repricing, refinancing, restructuring, debt-for-equity
 * swap, covenant amendment, waiver.
 *
 * `accountingTreatment` records the IFRS 9 / ASC 470 conclusion:
 * substantial modification (extinguishment + new), or non-substantial
 * (continue accounting + modify EIR).
 */
@Model({
  tableName: 'acc_debt_modifications',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DebtModification extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    instrumentId: { type: 'uuid', required: true, reference: { table: 'acc_debt_instruments', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    modificationKind: {
      type: 'enum',
      enumName: 'acc_debt_modification_kind_enum',
      enum: ['extension', 'repricing', 'increase_facility', 'partial_paydown', 'refinance_replacement', 'restructuring_distressed', 'debt_for_equity_swap', 'covenant_amendment', 'waiver_one_off', 'forbearance', 'novation', 'spin_off'],
      required: true,
    },
    effectiveDate: { type: 'date', required: true },

    accountingTreatment: {
      type: 'enum',
      enumName: 'acc_debt_modification_treatment_enum',
      enum: ['non_substantial_modification', 'substantial_extinguishment', 'tdr_troubled_debt', 'continuation_no_change'],
      required: true,
      default: 'non_substantial_modification',
    },

    // ─── Changed parameters ────────────────────────────────────────
    newMaturityDate: { type: 'date' },
    newFixedRatePct: { type: 'decimal', precision: 9, scale: 4 },
    newFloatingSpreadBps: { type: 'integer' },
    newPaymentCadence: { type: 'string', length: 60 },
    newFacilityAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Economic impact ───────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    cashConsiderationPaid: { type: 'decimal', precision: 24, scale: 6 },
    feesIncurred: { type: 'decimal', precision: 24, scale: 6 },
    gainLossRecognized: { type: 'decimal', precision: 24, scale: 6 },
    newEffectiveInterestRatePct: { type: 'decimal', precision: 9, scale: 4 },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    supersededScheduleStartSequence: { type: 'integer' },

    state: {
      type: 'enum',
      enumName: 'acc_debt_modification_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'applied', 'reversed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    approvalRunId: { type: 'uuid', reference: { table: 'acc_approval_runs', field: 'id', onDelete: 'SET NULL' } },
    appliedAt: { type: 'datetime' },

    rationale: { type: 'text' },
    documentRefs: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['instrumentId', 'sequence'] },
    { columns: ['effectiveDate'] },
    { columns: ['state'] },
  ]
}
