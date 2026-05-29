import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentProvider — catalog row per supported provider (Stripe, Adyen,
 * HyperPay, Moyasar, Tap, PayTabs, Mada, STC Pay, Apple Pay, Google
 * Pay, Tabby BNPL, Tamara, Cash-on-Delivery).
 *
 * `capabilities` declares what the provider can do in the abstract so
 * the gateway router can pick the right one for a use case (e.g.
 * "collect SAR card payments with 3DS" → Moyasar; "ACH debit in USD" →
 * Stripe; "BNPL split in 4" → Tabby).
 */
@Model({
  tableName: 'acc_payment_providers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class PaymentProvider extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // 'stripe','adyen','moyasar','hyperpay','tap','paytabs','tabby','tamara','mada','stc_pay','apple_pay','google_pay'
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    logoUrl: { type: 'string', length: 500 },
    brandColor: { type: 'string', length: 20 },

    providerKind: {
      type: 'enum',
      enumName: 'acc_payment_provider_kind_enum',
      enum: ['gateway', 'aggregator', 'bnpl', 'wallet', 'bank_transfer', 'cash', 'crypto', 'remittance', 'marketplace'],
      required: true,
      default: 'gateway',
    },

    // ─── Capabilities ──────────────────────────────────────────────
    capabilities: { type: 'jsonb', required: true },
    /**
     * { collect: ['card_3ds','mada','apple_pay','google_pay','ach_debit','sepa_debit','bank_transfer'],
     *   disburse: ['ach','sepa','wire','rtgs','wallet_topup'],
     *   bnpl: ['split_4','installments_3_6_12'],
     *   refunds: ['partial','full','async'],
     *   chargebacks: true,
     *   subscriptions: true,
     *   marketplace_split: true,
     *   webhooks: ['payment_intent.succeeded','charge.refunded','payout.paid'],
     *   threeDs2: true,
     *   pci_scope: 'sad_box' | 'redirect' | 'js_sdk' }
     */
    supportedCountries: { type: 'jsonb' },                                       // ['SA','AE','EG','US','EU']
    supportedCurrencies: { type: 'jsonb' },                                      // ['SAR','AED','USD','EUR']
    supportedMethods: { type: 'jsonb' },                                          // ['card','mada','apple_pay','tabby','bank_transfer']

    // ─── Fee model ──────────────────────────────────────────────────
    feeModel: { type: 'jsonb' },                                                  // {percent:1.85, fixedFils:25, currency:'SAR'}
    settlementCadence: {
      type: 'enum',
      enumName: 'acc_payment_provider_settlement_cadence_enum',
      enum: ['instant', 'same_day', 't_plus_1', 't_plus_2', 't_plus_7', 'weekly', 'monthly', 'manual'],
      default: 't_plus_2',
    },
    settlementCurrencyCode: { type: 'string', length: 3 },

    // ─── Documentation / endpoints ─────────────────────────────────
    docsUrl: { type: 'string', length: 500 },
    dashboardUrl: { type: 'string', length: 500 },
    sandboxApiEndpoint: { type: 'string', length: 500 },
    productionApiEndpoint: { type: 'string', length: 500 },
    webhookSpec: { type: 'jsonb' },

    // ─── Compliance ────────────────────────────────────────────────
    pciCompliantSelfHosted: { type: 'boolean', default: false },
    requires3dsByLaw: { type: 'boolean', default: false },                       // PSD2 SCA / Saudi 3DS mandate

    isActive: { type: 'boolean', default: true, required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['providerKind', 'isActive'] },
  ]
}
