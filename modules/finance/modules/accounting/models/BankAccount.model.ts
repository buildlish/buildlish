import { BaseModel, Model } from '@buildlish/core'

/**
 * Bank Account — a real-world bank account owned by the company.
 *
 * Bound 1-to-1 to an accounting Journal (the bank journal) so all
 * Payments and BankStatements posted through that journal hit the
 * correct GL account. IBAN, SWIFT, account number, beneficiary
 * details live here — not on Journal — so the same account can be
 * surfaced in other modules (Payroll, Treasury, AP wires) without
 * leaking journal concerns.
 */
@Model({
  tableName: 'bank_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BankAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    name:           { type: 'string', required: true, length: 200 },
    accountNumber:  { type: 'string', required: true, length: 100, unique: true },
    iban:           { type: 'string', length: 50 },
    swift:          { type: 'string', length: 20 },
    routingNumber:  { type: 'string', length: 50,
                      help: 'US ABA, UK sort code, etc.' },

    // ── Bank ──
    bankName:       { type: 'string', length: 200 },
    bankBranch:     { type: 'string', length: 200 },
    bankAddress:    { type: 'text' },
    bankCountryId:  { type: 'uuid', reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },
    bankCountryCode:{ type: 'string', length: 2 },

    // ── Ownership ──
    companyId:      { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    partnerId:      { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                      help: 'Set when this is a vendor/customer beneficiary account, not our own' },

    // ── Accounting linkage ──
    journalId:      { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },
    glAccountId:    { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' },
                      help: 'The GL cash/bank account this maps to' },

    // ── Money ──
    currencyId:     { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:   { type: 'string', length: 3 },
    openingBalance: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    currentBalance: { type: 'decimal', precision: 24, scale: 6, default: '0', readonly: true },
    availableBalance:{ type: 'decimal', precision: 24, scale: 6 },
    pendingBalance: { type: 'decimal', precision: 24, scale: 6 },
    creditLimit:    { type: 'decimal', precision: 24, scale: 6 },           // for credit cards / overdrafts
    baseCurrencyCode: { type: 'string', length: 3 },                        // company base currency
    baseCurrentBalance: { type: 'decimal', precision: 24, scale: 6 },       // currentBalance converted to base
    baseAvailableBalance: { type: 'decimal', precision: 24, scale: 6 },
    lastSyncedAt:   { type: 'datetime' },

    // ── Live feed (set when sourced via accounting-banking) ──
    connectionId: { type: 'uuid', reference: { table: 'acc_bank_connections', field: 'id', onDelete: 'SET NULL' } },
    providerAccountId: { type: 'string', length: 200 },                     // Plaid/GoCardless account id
    feedSource: {
      type: 'enum',
      enumName: 'acc_bank_account_feed_source_enum',
      enum: ['manual', 'live_feed', 'csv_import', 'ofx_import', 'mt940_import', 'qif_import'],
      default: 'manual',
      required: true,
    },

    // ── Type ──
    accountType: {
      type: 'enum',
      enumName: 'acc_bank_account_type_enum',
      enum: ['checking', 'savings', 'credit_card', 'loan', 'cash_in_hand', 'merchant', 'crypto', 'other'],
      default: 'checking',
      required: true,
    },

    // ── Payments integration ──
    isPrimary:      { type: 'boolean', default: false,
                      help: 'Default account for the company' },
    allowsInbound:  { type: 'boolean', default: true },
    allowsOutbound: { type: 'boolean', default: true },
    processorCode:  { type: 'string', length: 60, help: 'stripe / plaid / etc.' },
    processorAccountId: { type: 'string', length: 200 },

    // ── Misc ──
    sequence: { type: 'integer', default: 10 },
    color:    { type: 'string', length: 20 },
    isActive: { type: 'boolean', default: true },
    notes:    { type: 'text' },
  }

  static indexes = [
    { columns: ['accountNumber'], unique: true },
    { columns: ['iban'] },
    { columns: ['companyId', 'currencyCode'] },
    { columns: ['journalId'] },
    { columns: ['partnerId'] },
    { columns: ['connectionId'] },
    { columns: ['feedSource'] },
  ]
}
