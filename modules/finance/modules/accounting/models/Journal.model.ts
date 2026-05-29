import { BaseModel, Model } from '@buildlish/core'

/**
 * Journal — a bucket for entries of a given kind.
 *   Sales, Purchase, Bank, Cash, Misc, Stock, Tax adjustments, etc.
 *
 * Each journal binds default accounts (debit/credit) so common postings
 * don't repeat themselves on every entry. A journal can be currency-
 * scoped (a USD bank journal) or multi-currency (Misc).
 */
@Model({
  tableName: 'acc_journals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Journal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 20, unique: true },     // 'SAL', 'PUR', 'BNK-USD'

    journalType: {
      type: 'enum',
      enumName: 'acc_journal_type_enum',
      enum: ['sale', 'purchase', 'cash', 'bank', 'general', 'stock', 'tax', 'opening'],
      required: true,
    },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    defaultDebitAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    defaultCreditAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    suspenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },                                    // bank journal: unmatched-receipts holder

    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    sequencePrefix: { type: 'string', length: 20 },                         // 'SAL/' → SAL/2024/00001

    // Bank/cash journals only
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },
    bankAccountNumber: { type: 'string', length: 100 },
    bankBic: { type: 'string', length: 20 },

    color: { type: 'string', length: 20 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId', 'journalType'] },
  ]
}
