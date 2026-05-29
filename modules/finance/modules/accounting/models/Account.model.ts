import { BaseModel, Model } from '@buildlish/core'

/**
 * Account (Chart of Accounts node).
 *
 * Single hierarchical CoA per company. Each account points to an
 * AccountType which drives statement placement and normal balance side.
 *
 * Key design vs Odoo:
 *   - `parentPath` (materialised path) is maintained automatically so a
 *     "trial balance by parent group" is a SQL prefix scan instead of
 *     a recursive CTE.
 *   - `realtimeBalance` is the running balance refreshed on every
 *     JournalLine commit. Reports read it directly — no period-close
 *     required to "lock" numbers.
 *   - `currencyCode` makes per-account FX accounts trivial.
 */
@Model({
  tableName: 'acc_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Account extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 30 },                   // '1100' / '4001' / '5100-COGS'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    accountTypeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'acc_account_types', field: 'id', onDelete: 'RESTRICT' },
    },

    parentId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 1000 },                           // '/1000/1100/1110/'
    isGroup: { type: 'boolean', default: false },                           // grouping node (no postings)

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },                            // null = company currency
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },


    // Behavioural flags
    reconcile: { type: 'boolean', default: false },                         // payables/receivables
    deprecated: { type: 'boolean', default: false },

    // Tag-style classification (for analytic dashboards)
    tags: { type: 'jsonb' },

    // Realtime running balances — refreshed by JournalLine afterSave hook.
    // Reports read these directly; no period-close needed.
    realtimeBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    debitTotal: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    creditTotal: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    lastEntryAt: { type: 'datetime' },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['companyId', 'code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['parentPath'] },
    { columns: ['accountTypeId'] },
    { columns: ['isActive'] },
  ]
}
