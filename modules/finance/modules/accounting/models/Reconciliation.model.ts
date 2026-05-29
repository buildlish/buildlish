import { BaseModel, Model } from '@buildlish/core'

/**
 * Reconciliation — links one or more JournalLines together as "fully
 * matched". When the sum of debits == sum of credits across the linked
 * set, the partner balance is reduced by that amount.
 */
@Model({
  tableName: 'acc_reconciliations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Reconciliation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    accountId: { type: 'uuid', required: true },
    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    journalLineIds: { type: 'jsonb', required: true },                       // [JL ids in the match group]
    statementLineIds: { type: 'jsonb' },                                     // related bank statement lines

    matchedAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    matchedAt: { type: 'datetime', required: true },
    matchedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    isFull: { type: 'boolean', default: true },                              // partial = isFull=false
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['partnerId'] },
    { columns: ['accountId'] },
    { columns: ['matchedAt'] },
  ]
}
