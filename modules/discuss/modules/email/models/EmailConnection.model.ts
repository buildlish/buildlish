import { BaseModel, Model } from '@buildlish/core'

/**
 * EmailConnection — 1:1 extension of a `discuss_channels` row where
 * `kind='email'`. Holds the IMAP (inbound) + SMTP (outbound)
 * credentials for a mailbox. The poll loop reads IMAP; sends go
 * through SMTP. Threading is by the sender address so a customer's
 * mail collapses into one conversation (Chatwoot's lock-to-single
 * behaviour for email).
 */
@Model({
  tableName: 'email_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'IMAP/SMTP mailbox credentials for an email channel.',
    module: 'discuss.email',
    nameField: 'fromAddress',
  },
})
export class EmailConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },

    // ── Inbound (IMAP) ──
    imapHost: { type: 'string', length: 200 },
    imapPort: { type: 'integer', default: 993 },
    imapUser: { type: 'string', length: 200 },
    imapPassword: { type: 'text' },
    imapTls: { type: 'boolean', default: true },
    /** Highest IMAP UID we've already ingested — incremental fetch. */
    lastUid: { type: 'integer', default: 0 },

    // ── Outbound (SMTP) ──
    smtpHost: { type: 'string', length: 200 },
    smtpPort: { type: 'integer', default: 587 },
    smtpUser: { type: 'string', length: 200 },
    smtpPassword: { type: 'text' },
    smtpSecure: { type: 'boolean', default: false, help: 'true = implicit TLS (465); false = STARTTLS (587).' },

    fromAddress: { type: 'email', required: true },
    fromName: { type: 'string', length: 150 },

    /** How often to poll IMAP, in seconds. */
    pollIntervalSeconds: { type: 'integer', default: 60 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['fromAddress'] },
  ]
}
