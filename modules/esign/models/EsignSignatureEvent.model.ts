import { BaseModel, Model } from '@buildlish/core'

/**
 * EsignSignatureEvent — append-only audit log used to compose the
 * certificate-of-completion PDF. Every meaningful action (envelope sent,
 * signer opened, signed, declined, OTP issued, OTP verified, etc.) lands
 * here with timestamp + IP + user agent + geolocation.
 */
@Model({ tableName: 'esign_signature_events', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EsignSignatureEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    envelopeId: { type: 'uuid', required: true, reference: { table: 'esign_envelopes', field: 'id', onDelete: 'CASCADE' } },
    signerId: { type: 'uuid', reference: { table: 'esign_signers', field: 'id', onDelete: 'SET NULL' } },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    eventKind: {
      type: 'enum', enumName: 'esign_event_kind_enum',
      enum: [
        'envelope_created', 'envelope_sent', 'envelope_resent', 'envelope_voided', 'envelope_expired', 'envelope_completed',
        'signer_invited', 'signer_notified', 'signer_email_bounced', 'signer_opened', 'signer_viewed_page',
        'signer_auth_otp_sent', 'signer_auth_otp_verified', 'signer_auth_otp_failed', 'signer_auth_locked',
        'signer_consented_to_e_records', 'signer_started_signing', 'signer_field_filled',
        'signer_signed', 'signer_declined', 'signer_delegated',
        'reminder_sent', 'document_downloaded', 'certificate_generated', 'webhook_delivered', 'integration_synced',
      ],
      required: true,
    },
    description: { type: 'string', length: 500 },
    payload: { type: 'jsonb' },
    actorEmail: { type: 'string', length: 300 },
    actorName: { type: 'string', length: 200 },
    actorRole: { type: 'string', length: 60 },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    geolocationCity: { type: 'string', length: 120 },
    geolocationRegion: { type: 'string', length: 120 },
    geolocationCountry: { type: 'string', length: 2 },
    deviceFingerprint: { type: 'string', length: 200 },
    integrityHash: { type: 'string', length: 128 },
    previousEventHash: { type: 'string', length: 128 },
  }
  static indexes = [
    { columns: ['envelopeId', 'occurredAt'] },
    { columns: ['signerId', 'occurredAt'] },
    { columns: ['eventKind', 'occurredAt'] },
  ]
}
