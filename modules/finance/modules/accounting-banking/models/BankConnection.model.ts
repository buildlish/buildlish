import { BaseModel, Model } from '@buildlish/core'

/**
 * BankConnection — a live link between this tenant and a bank,
 * established via a provider (Plaid, GoCardless, …). One Connection can
 * carry multiple BankAccount rows (joint accounts, multi-currency etc.).
 *
 * Inspired by Midday's `bank_connections`, with these improvements:
 *   - Secrets stored *encrypted* (`accessTokenCipher` + `cipherKeyId`)
 *     using the platform KMS abstraction — never plaintext like Midday's
 *     raw `accessToken`.
 *   - Refresh state is first-class: `refreshState`, `nextRefreshAt`,
 *     `consecutiveFailures`, `expiringConsentAt` (for PSD2 90-day SCA).
 *   - `connectionFlow` captures user agent + ip + redirect URLs for
 *     audit (regulators love this).
 *   - `webhookSubscriptionId` so we can deregister cleanly on disconnect.
 */
@Model({
  tableName: 'acc_bank_connections',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BankConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    institutionId: { type: 'uuid', required: true, reference: { table: 'acc_bank_institutions', field: 'id', onDelete: 'RESTRICT' } },
    institutionCode: { type: 'string', length: 100 },                           // denorm — fast scans

    provider: {
      type: 'enum',
      enumName: 'acc_bank_provider_enum',
      enum: ['plaid', 'gocardless', 'teller', 'enable_banking', 'tarabut', 'lean', 'salt_edge', 'finicity', 'mx', 'tink', 'truelayer', 'stripe_financial_connections', 'manual_csv', 'manual_ofx', 'manual_mt940', 'open_banking_uk', 'sib_psd2'],
      required: true,
    },
    providerConnectionId: { type: 'string', length: 200 },                      // item_id (Plaid), requisition_id (GoCardless), …

    // ─── Display ────────────────────────────────────────────────────
    displayName: { type: 'string', length: 200 },                               // user-renameable
    logoUrl: { type: 'string', length: 500 },                                   // denorm from institution
    brandColor: { type: 'string', length: 10 },

    // ─── Secrets (encrypted) ────────────────────────────────────────
    accessTokenCipher: { type: 'text' },                                        // KMS-encrypted bytes (base64)
    refreshTokenCipher: { type: 'text' },
    cipherKeyId: { type: 'string', length: 100 },                               // KMS key version

    // ─── State machine ─────────────────────────────────────────────
    connectionState: {
      type: 'enum',
      enumName: 'acc_bank_connection_state_enum',
      enum: ['linking', 'active', 'login_required', 'reauthorize_required', 'consent_expiring', 'rate_limited', 'disconnected', 'error', 'archived'],
      required: true,
      default: 'linking',
    },
    errorCode: { type: 'string', length: 100 },                                 // provider-specific
    errorMessage: { type: 'string', length: 1000 },
    consecutiveFailures: { type: 'integer', default: 0 },

    // ─── Refresh / consent ─────────────────────────────────────────
    lastSyncedAt: { type: 'datetime' },
    lastSuccessfulSyncAt: { type: 'datetime' },
    nextRefreshAt: { type: 'datetime' },
    refreshIntervalMinutes: { type: 'integer', default: 240 },                  // 4h default
    expiringConsentAt: { type: 'datetime' },                                    // PSD2 SCA renewal deadline
    reauthorizedAt: { type: 'datetime' },

    // ─── Webhooks / events ─────────────────────────────────────────
    webhookSubscriptionId: { type: 'string', length: 200 },
    webhookSecret: { type: 'string', length: 200 },
    lastWebhookAt: { type: 'datetime' },

    // ─── Audit ─────────────────────────────────────────────────────
    connectedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    connectedAt: { type: 'datetime' },
    disconnectedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    disconnectedAt: { type: 'datetime' },
    connectionFlow: { type: 'jsonb' },                                          // {userAgent, ip, redirectUrl, deviceFingerprint}

    // ─── Telemetry ─────────────────────────────────────────────────
    accountsLinkedCount: { type: 'integer', default: 0 },
    transactionsSyncedCount: { type: 'integer', default: 0 },

    metadata: { type: 'jsonb' },                                                // provider-specific extras
  }

  static indexes = [
    { columns: ['institutionId'] },
    { columns: ['provider', 'providerConnectionId'] },
    { columns: ['connectionState'] },
    { columns: ['nextRefreshAt'] },
    { columns: ['expiringConsentAt'] },
    { columns: ['lastSyncedAt'] },
  ]
}
