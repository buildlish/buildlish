import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'acc_bank_statements',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BankStatement extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // 'BNK/2024/0001'
    journalId: { type: 'uuid', required: true, reference: { table: 'acc_journals', field: 'id', onDelete: 'RESTRICT' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    periodFrom: { type: 'date' },
    periodTo: { type: 'date' },

    openingBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    closingBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    computedBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },   // sum of lines + opening
    difference: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    state: {
      type: 'enum',
      enumName: 'acc_statement_state_enum',
      enum: ['draft', 'reviewed', 'reconciled', 'posted'],
      default: 'draft',
      required: true,
    },

    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    importedFile: { type: 'string', length: 500 },          // attachment URL of source MT940/CSV/QFX
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['journalId'] },
    { columns: ['state'] },
  ]
}
