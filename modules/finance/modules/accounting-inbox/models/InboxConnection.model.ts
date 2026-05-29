import { BaseModel, Model } from '@buildlish/core'

/**
 * InboxConnection — symmetric sibling of BankConnection, but for the
 * inbox side: Gmail/Outlook OAuth, IMAP, or a configured forwarding
 * email address.
 *
 * `provider='forwarding_email'` is special: there's no OAuth — we just
 * mint a unique inbound address (e.g. `inbox-7a2c@yourorg.buildlish.app`)
 * and listen for incoming SMTP. `localPart` stores that prefix.
 *
 * Improvements over Midday's `inboxAccounts`:
 *   - Filter rules live on the connection (`labelFilters`, `senderAllowlist`,
 *     `attachmentMinSize`) so each connection can have different policies.
 *   - `parsingHints` (jsonb) lets the OCR engine prefer a specific kind
 *     ("everything from billing@aws.com is a vendor_bill") without
 *     classification overhead.
 */
@Model({
  tableName: 'acc_inbox_connections',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class InboxConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    provider: {
      type: 'enum',
      enumName: 'acc_inbox_provider_enum',
      enum: ['forwarding_email', 'gmail_oauth', 'outlook_oauth', 'imap', 'whatsapp_business', 'telegram_bot', 'api_only'],
      required: true,
    },
    displayName: { type: 'string', required: true, length: 200 },

    // ─── Forwarding email (provider='forwarding_email') ────────────
    localPart: { type: 'string', length: 100 },                                 // 'inbox-7a2c' → inbox-7a2c@yourorg.buildlish.app
    forwardingAddress: { type: 'string', length: 300, unique: true },           // full address, denorm
    customDomain: { type: 'string', length: 200 },                              // when tenant owns the domain

    // ─── OAuth (Gmail/Outlook) ─────────────────────────────────────
    providerAccountId: { type: 'string', length: 300 },                         // gmail address / aad object id
    providerAccountEmail: { type: 'string', length: 300 },
    accessTokenCipher: { type: 'text' },
    refreshTokenCipher: { type: 'text' },
    cipherKeyId: { type: 'string', length: 100 },
    tokenExpiresAt: { type: 'datetime' },
    scopes: { type: 'jsonb' },                                                  // ['gmail.readonly','gmail.modify']

    // ─── IMAP (provider='imap') ────────────────────────────────────
    imapHost: { type: 'string', length: 200 },
    imapPort: { type: 'integer' },
    imapUsername: { type: 'string', length: 200 },
    imapPasswordCipher: { type: 'text' },
    imapUseTls: { type: 'boolean', default: true },
    imapMailbox: { type: 'string', length: 100, default: 'INBOX' },

    // ─── Filters ───────────────────────────────────────────────────
    labelFilters: { type: 'jsonb' },                                            // ['receipts','invoices']
    folderFilters: { type: 'jsonb' },
    senderAllowlist: { type: 'jsonb' },                                         // ['*@aws.com','noreply@stripe.com']
    senderBlocklist: { type: 'jsonb' },
    subjectKeywords: { type: 'jsonb' },                                         // ['invoice','receipt','فاتورة','وصل']
    attachmentMinBytes: { type: 'integer', default: 1024 },
    skipPlainTextEmails: { type: 'boolean', default: false },

    parsingHints: { type: 'jsonb' },                                            // {senderRules: [{match:'billing@aws.com', documentKind:'vendor_bill'}]}

    // ─── State ─────────────────────────────────────────────────────
    connectionState: {
      type: 'enum',
      enumName: 'acc_inbox_connection_state_enum',
      enum: ['active', 'paused', 'reauthorize_required', 'token_expired', 'error', 'archived'],
      required: true,
      default: 'active',
    },
    errorMessage: { type: 'string', length: 1000 },
    consecutiveFailures: { type: 'integer', default: 0 },

    lastSyncedAt: { type: 'datetime' },
    lastSuccessfulSyncAt: { type: 'datetime' },
    nextRefreshAt: { type: 'datetime' },
    refreshIntervalMinutes: { type: 'integer', default: 30 },
    pollHistoryCursor: { type: 'string', length: 200 },                         // Gmail historyId / Outlook deltaToken

    // ─── Telemetry ─────────────────────────────────────────────────
    itemsCaptured: { type: 'integer', default: 0 },
    itemsAutoMatched: { type: 'integer', default: 0 },
    itemsFlaggedSpam: { type: 'integer', default: 0 },

    createdByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['provider', 'providerAccountEmail'] },
    { columns: ['forwardingAddress'], unique: true },
    { columns: ['connectionState'] },
    { columns: ['nextRefreshAt'] },
  ]
}
