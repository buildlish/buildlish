import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtCovenantTest — one execution of a covenant test for a specific
 * test date. Records inputs used, computed value, headroom, breach
 * classification, evidence references.
 */
@Model({
  tableName: 'acc_debt_covenant_tests',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DebtCovenantTest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    covenantId: { type: 'uuid', required: true, reference: { table: 'acc_debt_covenants', field: 'id', onDelete: 'CASCADE' } },
    testDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    triggeredBy: {
      type: 'enum',
      enumName: 'acc_debt_covenant_test_trigger_enum',
      enum: ['scheduled', 'on_demand', 'period_close', 'drawdown_event', 'amendment', 'audit_request'],
      default: 'scheduled',
    },

    // ─── Result ────────────────────────────────────────────────────
    inputsSnapshot: { type: 'jsonb' },                                           // numerator components, dimensions used
    computedValue: { type: 'decimal', precision: 24, scale: 6 },
    thresholdValueAtTest: { type: 'decimal', precision: 24, scale: 6 },
    headroomAbsolute: { type: 'decimal', precision: 24, scale: 6 },
    headroomPct: { type: 'decimal', precision: 9, scale: 4 },

    outcome: {
      type: 'enum',
      enumName: 'acc_debt_covenant_test_outcome_enum',
      enum: ['pass', 'watch', 'breach', 'pass_with_qualification', 'cannot_compute'],
      required: true,
    },
    breachClassification: {
      type: 'enum',
      enumName: 'acc_debt_covenant_test_breach_class_enum',
      enum: ['none', 'minor', 'material', 'event_of_default'],
      default: 'none',
    },
    cureStatus: {
      type: 'enum',
      enumName: 'acc_debt_covenant_test_cure_status_enum',
      enum: ['n_a', 'within_cure_window', 'cured', 'waived', 'not_cured'],
      default: 'n_a',
    },
    cureDeadline: { type: 'date' },
    waivedAt: { type: 'datetime' },
    waivedByDocumentId: { type: 'uuid' },                                         // links a waiver letter (doc_documents)

    // ─── Reporting ─────────────────────────────────────────────────
    certificateDocumentId: { type: 'uuid' },                                      // compliance certificate
    submittedToLenderAt: { type: 'datetime' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['covenantId', 'testDate'] },
    { columns: ['outcome', 'testDate'] },
    { columns: ['breachClassification'] },
  ]
}
