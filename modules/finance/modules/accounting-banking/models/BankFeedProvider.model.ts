import { BaseModel, Model } from '@buildlish/core'

/**
 * BankFeedProvider — configuration record for a bank-feed aggregator
 * vendor (Plaid, Lean, SaltEdge, Yodlee, Fintable, Basiq, Tarabut,
 * Teller, EnableBanking, GoCardless, Stripe Financial Connections,
 * TrueLayer, Tink, MX, Finicity, or manual CSV/OFX/MT940 import).
 *
 * The existing `BankConnection.provider` enum already lists the vendor
 * identifiers — this table is where operators configure the
 * per-environment credentials (prod vs sandbox), health thresholds,
 * routing preferences by country, and the failover order used when
 * linking a new bank.
 *
 * Distinct from `BankInstitution` (which is a *bank* — Al Rajhi, Chase,
 * HSBC — and can be linkable via multiple providers).
 */
@Model({
  tableName: 'acc_bank_feed_providers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Aggregator-vendor configuration (Plaid/Lean/SaltEdge/…) — credentials, capabilities, health, failover order.',
    module: 'accounting-banking',
    nameField: 'name',
    summaryFields: ['vendorCode', 'environment', 'healthState', 'failoverPriority', 'isDefault'],
  },
})
export class BankFeedProvider extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    /** Which aggregator vendor. Mirrors BankConnection.provider values. */
    vendorCode: {
      type: 'enum',
      enumName: 'acc_bank_feed_provider_vendor_enum',
      enum: [
        'plaid', 'yodlee', 'salt_edge', 'lean', 'fintable', 'basiq', 'tarabut',
        'teller', 'enable_banking', 'gocardless', 'stripe_financial_connections',
        'truelayer', 'tink', 'mx', 'finicity',
        'open_banking_uk', 'sib_psd2',
        'manual_csv', 'manual_ofx', 'manual_mt940', 'manual_camt053',
      ],
      required: true,
      default: 'plaid',
    },
    environment: {
      type: 'enum',
      enumName: 'acc_bank_feed_provider_environment_enum',
      enum: ['sandbox', 'development', 'production'],
      required: true,
      default: 'production',
    },

    /** Encrypted credentials (KMS ciphertext + key version). Never plaintext. */
    clientIdCipher: { type: 'text' },
    clientSecretCipher: { type: 'text' },
    apiKeyCipher: { type: 'text' },
    webhookSigningSecretCipher: { type: 'text' },
    cipherKeyId: { type: 'string', length: 100 },
    /** Non-secret identifiers (safe to display in admin UI). */
    publicClientId: { type: 'string', length: 200 },
    accountReference: { type: 'string', length: 200 },

    baseApiUrl: { type: 'string', length: 500 },
    linkUiOrigin: { type: 'string', length: 500 },
    webhookCallbackUrl: { type: 'string', length: 1000 },
    redirectUri: { type: 'string', length: 1000 },
    oauthRedirectUri: { type: 'string', length: 1000 },

    /** Capability & coverage. */
    supportedCountryCodesJson: { type: 'jsonb' },
    supportedInstitutionsCount: { type: 'integer' },
    supportedCurrencyCodesJson: { type: 'jsonb' },
    supportsTransactionCategories: { type: 'boolean', default: true },
    supportsAccountBalance: { type: 'boolean', default: true },
    supportsHistoricalTransactions: { type: 'boolean', default: true },
    supportsMerchantEnrichment: { type: 'boolean', default: true },
    supportsWebhooks: { type: 'boolean', default: true },
    supportsPaymentInitiation: { type: 'boolean', default: false },
    supportsAccountVerification: { type: 'boolean', default: false },
    supportsInvestments: { type: 'boolean', default: false },
    supportsLiabilities: { type: 'boolean', default: false },
    supportsIdentityLookup: { type: 'boolean', default: false },
    historicalTransactionDaysAvailable: { type: 'integer' },

    /** Rate limits + throughput budget. */
    rateLimitPerSecond: { type: 'integer' },
    rateLimitPerMinute: { type: 'integer' },
    rateLimitPerHour: { type: 'integer' },
    concurrentLinkSessionsLimit: { type: 'integer' },

    /** Failover — the router picks a provider per country by capability + this. */
    failoverPriority: { type: 'integer', default: 100, help: 'Lower value = tried first when linking a new institution.' },
    preferForCountryCodesJson: { type: 'jsonb' },
    excludeForCountryCodesJson: { type: 'jsonb' },
    isDefault: { type: 'boolean', default: false },

    /** Health. */
    healthState: {
      type: 'enum',
      enumName: 'acc_bank_feed_provider_health_state_enum',
      enum: ['healthy', 'degraded', 'failing', 'circuit_open', 'maintenance', 'suspended_by_us', 'suspended_by_vendor'],
      default: 'healthy',
    },
    lastHealthCheckAt: { type: 'datetime' },
    successRateLast24hPct: { type: 'decimal', precision: 5, scale: 2 },
    averageLinkLatencyMs: { type: 'integer' },
    averageSyncLatencyMs: { type: 'integer' },
    monthlyActiveConnectionsCount: { type: 'integer', default: 0 },
    monthlyTransactionsSyncedCount: { type: 'integer', default: 0 },
    monthlySpendUsd: { type: 'decimal', precision: 12, scale: 4, default: 0 },

    state: {
      type: 'enum',
      enumName: 'acc_bank_feed_provider_state_enum',
      enum: ['draft', 'testing', 'live', 'sunset', 'archived'],
      required: true,
      default: 'draft',
    },
    isActive: { type: 'boolean', default: true },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['vendorCode', 'environment'] },
    { columns: ['state', 'failoverPriority'] },
    { columns: ['healthState'] },
    { columns: ['isDefault'] },
  ]
}
