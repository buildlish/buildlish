import { BaseModel, Model } from '@buildlish/core'

/**
 * BankInstitution — shared, multi-tenant-readonly catalog of banks
 * we know how to connect to. Each row is "Chase", "HSBC UK", "Al Rajhi",
 * "Stripe Treasury", etc.
 *
 * Inspired by Midday's `institutions`, with these improvements:
 *   - `availableProviders` (jsonb) lists every provider that can connect
 *     to this institution, not just one. The same bank can be reachable
 *     via Plaid + GoCardless + manual feed — the user picks at connect time.
 *   - `popularityScore` is region-aware (`popularityByCountry` jsonb) so
 *     KSA users see Al Rajhi at the top, not Chase.
 *   - `oauthFlow` (jsonb) declares the auth shape statically — the UI can
 *     render the right flow without per-provider hardcoding.
 *   - `lastVerifiedAt` + `healthStatus` so the catalog flags institutions
 *     where a provider is currently broken.
 */
@Model({
  tableName: 'acc_bank_institutions',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: true,
})
export class BankInstitution extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, unique: true },        // e.g. 'ksa_alrajhi', 'us_chase'
    name: { type: 'string', required: true, length: 200 },
    legalName: { type: 'string', length: 300 },

    // ─── Geo ────────────────────────────────────────────────────────
    countryCode: { type: 'string', length: 2, required: true },
    countryCodes: { type: 'jsonb' },                                            // ['SA','AE'] — for cross-border banks
    bicSwift: { type: 'string', length: 20 },
    primaryCurrency: { type: 'string', length: 3 },
    supportedCurrencies: { type: 'jsonb' },                                     // ['USD','EUR',...]

    // ─── Branding ──────────────────────────────────────────────────
    logoUrl: { type: 'string', length: 500 },
    iconUrl: { type: 'string', length: 500 },
    brandColor: { type: 'string', length: 10 },                                 // hex
    website: { type: 'string', length: 300 },
    customerSupportPhone: { type: 'string', length: 50 },

    // ─── Providers ─────────────────────────────────────────────────
    availableProviders: { type: 'jsonb', required: true },
    /**
     * [{ provider: 'plaid', externalId: 'ins_5', features: ['transactions','balances','identity'] },
     *  { provider: 'gocardless', externalId: 'CHASE_BANK_US_CHASUS33', features: ['transactions','balances'] }]
     */
    preferredProvider: {
      type: 'enum',
      enumName: 'acc_bank_provider_enum',
      enum: ['plaid', 'gocardless', 'teller', 'enable_banking', 'tarabut', 'lean', 'salt_edge', 'finicity', 'mx', 'tink', 'truelayer', 'stripe_financial_connections', 'manual_csv', 'manual_ofx', 'manual_mt940', 'open_banking_uk', 'sib_psd2'],
    },

    oauthFlow: { type: 'jsonb' },
    /**
     * { kind: 'oauth_redirect' | 'credentials' | 'app2app' | 'totp' | 'sms_otp',
     *   credentialFields: [{key:'username',label:'Username',type:'text'}, …],
     *   redirectUrl: '…', mobileDeepLink: '…' }
     */

    // ─── Capabilities ──────────────────────────────────────────────
    supportsTransactions: { type: 'boolean', default: true },
    supportsBalances: { type: 'boolean', default: true },
    supportsHoldings: { type: 'boolean', default: false },
    supportsPaymentInitiation: { type: 'boolean', default: false },             // PSD2 PIS
    supportsAccountAggregation: { type: 'boolean', default: true },             // PSD2 AIS
    supportsStandingOrders: { type: 'boolean', default: false },

    // ─── Discovery / ranking ───────────────────────────────────────
    popularityScore: { type: 'integer', default: 0 },
    popularityByCountry: { type: 'jsonb' },                                     // {SA: 95, AE: 60}
    aliases: { type: 'jsonb' },                                                 // ['alrajhi','al rajhi bank','مصرف الراجحي']

    // ─── Health ────────────────────────────────────────────────────
    healthStatus: {
      type: 'enum',
      enumName: 'acc_bank_institution_health_enum',
      enum: ['healthy', 'degraded', 'down', 'maintenance', 'deprecated', 'unverified'],
      default: 'healthy',
    },
    healthMessage: { type: 'string', length: 300 },
    lastVerifiedAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true, required: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['countryCode', 'popularityScore'] },
    { columns: ['preferredProvider'] },
    { columns: ['healthStatus'] },
    { columns: ['isActive'] },
  ]
}
