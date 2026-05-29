import { BaseModel, Model } from '@buildlish/core'

/**
 * BookMapping — translate the primary book's Account to a corresponding
 * Account in a secondary book when the chart of accounts differs (e.g.
 * IFRS book uses different equity buckets than US GAAP book).
 */
@Model({
  tableName: 'acc_book_mappings',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BookMapping extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromBookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'CASCADE' } },
    toBookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'CASCADE' } },

    fromAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'CASCADE' } },
    fromAccountCode: { type: 'string', length: 50 },
    fromAccountTypeCode: { type: 'string', length: 50 },

    toAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'CASCADE' } },
    toAccountCode: { type: 'string', length: 50 },

    mappingKind: {
      type: 'enum',
      enumName: 'acc_book_mapping_kind_enum',
      enum: ['account_to_account', 'split_proportional', 'split_by_dim', 'rule_engine', 'identity'],
      required: true,
      default: 'account_to_account',
    },
    splitRule: { type: 'jsonb' },                                                // {pct: 60→A, 40→B} or {byDim:'departmentId'}

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['fromBookId', 'toBookId'] },
    { columns: ['fromAccountId'] },
    { columns: ['toAccountId'] },
    { columns: ['isActive'] },
  ]
}
