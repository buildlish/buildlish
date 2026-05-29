import { BaseModel, Model } from '@buildlish/core'

/**
 * TaxReturnLine — one line/box on the return. Each line holds the
 * computed amount, the formula/filter used, the drill-back filter that
 * a reviewer can click to see the underlying LedgerEntry rows.
 */
@Model({
  tableName: 'acc_tax_return_lines',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class TaxReturnLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    returnId: { type: 'uuid', required: true, reference: { table: 'acc_tax_returns', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    boxCode: { type: 'string', required: true, length: 60 },                    // 'box_1', '5a', 'Output_VAT_15'
    boxLabel: { type: 'string', length: 300 },
    boxGroup: { type: 'string', length: 100 },                                  // section/grouping for UI

    lineKind: {
      type: 'enum',
      enumName: 'acc_tax_return_line_kind_enum',
      enum: ['filter_sum', 'formula', 'manual_entry', 'subtotal', 'total', 'memo'],
      required: true,
      default: 'filter_sum',
    },

    // ─── Source ─────────────────────────────────────────────────────
    sourceFilter: { type: 'jsonb' },                                                              // copied from template + materialised for drill-back
    sourceFormula: { type: 'jsonb' },                                                             // for lineKind='formula'
    dependsOnBoxCodes: { type: 'jsonb' },

    // ─── Amount ─────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true, default: '0' },
    baseAmount: { type: 'decimal', precision: 24, scale: 6 },                                     // net of tax
    taxAmount: { type: 'decimal', precision: 24, scale: 6 },
    quantity: { type: 'decimal', precision: 18, scale: 4 },                                       // e.g. number of invoices contributing

    // ─── Adjustments / overrides ───────────────────────────────────
    computedAmount: { type: 'decimal', precision: 24, scale: 6 },                                 // pre-override
    overrideAmount: { type: 'decimal', precision: 24, scale: 6 },                                 // manual override (if set, amount = this)
    overrideReason: { type: 'string', length: 500 },
    overriddenByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    contributingEntryIds: { type: 'jsonb' },                                                       // [LedgerEntry ids] — drill-back
    contributingEntryCount: { type: 'integer' },

    isReadOnly: { type: 'boolean', default: false },                                              // computed lines that can't be manually edited
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['returnId', 'sequence'] },
    { columns: ['boxCode'] },
    { columns: ['boxGroup'] },
  ]
}
