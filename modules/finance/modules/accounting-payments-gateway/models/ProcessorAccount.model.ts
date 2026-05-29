import { BaseModel, Model } from '@buildlish/core'

/**
 * ProcessorAccount — this tenant's account with a specific provider
 * (one Stripe account, one Moyasar merchant, one Tap business). Holds
 * KMS-encrypted credentials, webhook secret, default fees, and the GL
 * accounts that fees / refunds / chargebacks should post to.
 */
@Model({
  tableName: 'acc_processor_accounts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProcessorAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    providerId: { type: 'uuid', required: true, reference: { table: 'acc_payment_providers', field: 'id', onDelete: 'RESTRICT' } },
    providerCode: { type: 'string', length: 60 },                                // denorm

    environment: {
      type: 'enum',
      enumName: 'acc_processor_environment_enum',
      enum: ['sandbox', 'live'],
      required: true,
      default: 'sandbox',
    },

    // ─── Identity ───────────────────────────────────────────────────
    providerAccountId: { type: 'string', length: 200 },                          // Stripe acct_…, Moyasar merchant id
    publishableKey: { type: 'string', length: 500 },                             // OK to expose to clients
    secretKeyCipher: { type: 'text' },                                           // KMS-encrypted
    webhookSecretCipher: { type: 'text' },
    apiAuthHeaderCipher: { type: 'text' },                                       // for providers using basic-auth
    cipherKeyId: { type: 'string', length: 100 },

    // ─── Use ───────────────────────────────────────────────────────
    isDefaultForCollect: { type: 'boolean', default: false },
    isDefaultForDisburse: { type: 'boolean', default: false },
    primaryCurrencyCode: { type: 'string', length: 3 },
    supportedCurrencies: { type: 'jsonb' },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },         // settlement bank

    // ─── Routing rules (when multiple processors configured) ───────
    routingRules: { type: 'jsonb' },
    /**
     * [{ currency:'SAR', method:'card', useAccountCode:'moyasar_prod' },
     *  { country:'EG', useAccountCode:'paytabs_eg' },
     *  { default:true, useAccountCode:'stripe_global' }]
     */

    // ─── GL linkage ────────────────────────────────────────────────
    clearingAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    feeExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    refundClearingAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    chargebackAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    reserveAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── Operational state ────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_processor_account_state_enum',
      enum: ['draft', 'verifying', 'active', 'restricted', 'paused', 'closed', 'error'],
      required: true,
      default: 'draft',
    },
    lastVerifiedAt: { type: 'datetime' },
    errorMessage: { type: 'string', length: 1000 },

    // ─── Limits ────────────────────────────────────────────────────
    monthlyVolumeLimit: { type: 'decimal', precision: 24, scale: 6 },
    perTxnLimit: { type: 'decimal', precision: 24, scale: 6 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['providerId', 'environment'] },
    { columns: ['state'] },
    { columns: ['companyId', 'environment'] },
  ]
}
