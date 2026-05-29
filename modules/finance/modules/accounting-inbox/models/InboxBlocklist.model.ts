import { BaseModel, Model } from '@buildlish/core'

/**
 * InboxBlocklist — senders / domains / subjects to silently drop
 * (marketing noise, internal reply-alls, malformed forwards).
 *
 * Better than Midday's `inboxBlocklist`:
 *   - Per-connection scope (`connectionId`, nullable=global) so a noisy
 *     domain can be blocked on one mailbox without affecting others.
 *   - Pattern matching beyond exact (regex, glob, domain-prefix) via
 *     `matchMode`.
 *   - Auto-expiry (`expiresAt`) for temporary blocks (e.g. "snooze this
 *     vendor's marketing for 60 days").
 *   - `learnedFromItemId` so we can show "you blocked this because you
 *     archived 3 emails from them" reasoning.
 */
@Model({
  tableName: 'acc_inbox_blocklist',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class InboxBlocklist extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    connectionId: { type: 'uuid', reference: { table: 'acc_inbox_connections', field: 'id', onDelete: 'CASCADE' } },           // null = global

    blockKind: {
      type: 'enum',
      enumName: 'acc_inbox_block_kind_enum',
      enum: ['sender_email', 'sender_domain', 'subject_pattern', 'attachment_hash', 'mime_type', 'language'],
      required: true,
    },
    matchValue: { type: 'string', required: true, length: 300 },
    matchMode: {
      type: 'enum',
      enumName: 'acc_inbox_block_match_mode_enum',
      enum: ['exact', 'glob', 'regex', 'domain_prefix', 'contains'],
      required: true,
      default: 'exact',
    },

    reason: {
      type: 'enum',
      enumName: 'acc_inbox_block_reason_enum',
      enum: ['marketing', 'phishing_suspected', 'duplicate_source', 'wrong_team', 'manual_archive', 'user_request', 'auto_learned'],
      default: 'manual_archive',
    },

    expiresAt: { type: 'datetime' },                                            // null = permanent

    learnedFromItemId: { type: 'uuid', reference: { table: 'acc_inbox_items', field: 'id', onDelete: 'SET NULL' } },
    addedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    hitCount: { type: 'integer', default: 0 },                                  // how many incoming items this rule has dropped
    lastHitAt: { type: 'datetime' },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['blockKind', 'matchValue'] },
    { columns: ['connectionId'] },
    { columns: ['expiresAt'] },
  ]
}
