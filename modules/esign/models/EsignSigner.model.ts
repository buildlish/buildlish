import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * EsignSigner — one party on an envelope. Order matters in sequential
 * flows. Each signer carries its own access URL, authentication state,
 * and final signature artefacts.
 */
@Model({ tableName: 'esign_signers', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EsignSigner extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    envelopeId: { type: 'uuid', required: true, reference: { table: 'esign_envelopes', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    roleName: { type: 'string', length: 100 },
    role: {
      type: 'enum', enumName: 'esign_signer_role_enum',
      enum: ['signer', 'approver', 'reviewer', 'witness', 'notary', 'cc', 'in_person_signer', 'editor'],
      default: 'signer',
    },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    name: { type: 'string', required: true, length: 200 },
    email: { type: 'string', required: true, length: 300 },
    phone: { type: 'string', length: 50 },
    locale: { type: 'string', length: 10, default: 'en' },
    accessToken: { type: 'string', length: 200, unique: true },
    accessUrl: { type: 'string', length: 1000 },
    state: {
      type: 'enum', enumName: 'esign_signer_state_enum',
      enum: ['pending', 'queued', 'notified', 'opened', 'authenticated', 'in_progress', 'signed', 'declined', 'delegated', 'expired', 'auth_failed', 'bounced'],
      required: true, default: 'pending',
    },
    invitedAt: { type: 'datetime' },
    notifiedAt: { type: 'datetime' },
    firstOpenedAt: { type: 'datetime' },
    authenticatedAt: { type: 'datetime' },
    signedAt: { type: 'datetime' },
    declinedAt: { type: 'datetime' },
    declinedReason: { type: 'string', length: 500 },
    delegatedToSignerId: { type: 'uuid', reference: { table: 'esign_signers', field: 'id', onDelete: 'SET NULL' } },
    delegatedAt: { type: 'datetime' },
    delegationReason: { type: 'string', length: 500 },
    authMethod: {
      type: 'enum', enumName: 'esign_signer_auth_method_enum',
      enum: ['none', 'email_otp', 'sms_otp', 'phone_call', 'kba', 'id_verification', 'sso'],
      default: 'email_otp',
    },
    authAttemptCount: { type: 'integer', default: 0 },
    authLastAttemptAt: { type: 'datetime' },
    signatureImageUrl: { type: 'string', length: 1000 },
    signatureMethod: {
      type: 'enum', enumName: 'esign_signer_signature_method_enum',
      enum: ['typed', 'drawn', 'uploaded', 'click_to_sign', 'biometric'],
      default: 'click_to_sign',
    },
    signatureHash: { type: 'string', length: 128 },
    consentToElectronicRecords: { type: 'boolean', default: false },
    consentTimestamp: { type: 'datetime' },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    geolocationCity: { type: 'string', length: 120 },
    geolocationCountry: { type: 'string', length: 2 },
    reminderSentCount: { type: 'integer', default: 0 },
    lastReminderAt: { type: 'datetime' },
  }
  static indexes = [
    { columns: ['envelopeId', 'sequence'] },
    { columns: ['envelopeId', 'state'] },
    { columns: ['email'] },
    { columns: ['accessToken'], unique: true },
    { columns: ['contactId'] },
  ]

  static async actionRemind(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const signer = await (this as any).findById(id)
      const count = (signer?.reminderSentCount || 0) + 1
      await (this as any).update(id, { lastReminderAt: now, reminderSentCount: count })
      eventBus.emit('esign:signer_reminded', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} signer(s) reminded`, type: 'info' as const }
  }
}
