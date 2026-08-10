import { BaseModel, Model } from '@buildlish/core'

/**
 * EsignCertificate — the canonical evidence record for a completed
 * envelope. One row per envelope. Carries the final signed PDF hash,
 * the certificate-of-completion PDF, and a cryptographic chain summary
 * derived from `esign_signature_events`.
 */
@Model({ tableName: 'esign_certificates', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class EsignCertificate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    envelopeId: { type: 'uuid', required: true, unique: true, reference: { table: 'esign_envelopes', field: 'id', onDelete: 'CASCADE' } },
    certificateNumber: { type: 'string', required: true, length: 80, unique: true },
    generatedAt: { type: 'datetime', required: true, default: 'NOW()' },
    finalDocumentUrl: { type: 'string', length: 1000 },
    finalDocumentHash: { type: 'string', length: 128 },
    finalDocumentSizeBytes: { type: 'integer' },
    certificatePdfUrl: { type: 'string', length: 1000 },
    certificatePdfHash: { type: 'string', length: 128 },
    chainHashHead: { type: 'string', length: 128 },
    signerCount: { type: 'integer', default: 0 },
    eventCount: { type: 'integer', default: 0 },
    issuedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    issuedByName: { type: 'string', length: 200 },
    legalFramework: {
      type: 'enum', enumName: 'esign_certificate_legal_framework_enum',
      enum: ['esign_act_us', 'ueta_us', 'eidas_eu', 'uk_eidas', 'zatca_ksa', 'uae_etsl', 'india_it_act', 'singapore_eta', 'australia_eta', 'other'],
      default: 'esign_act_us',
    },
    signatureAssuranceLevel: {
      type: 'enum', enumName: 'esign_certificate_assurance_level_enum',
      enum: ['simple', 'advanced', 'qualified'],
      default: 'simple',
    },
    archiveLocationUrl: { type: 'string', length: 1000 },
    retentionUntil: { type: 'date' },
    isLockedForLegalHold: { type: 'boolean', default: false },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['envelopeId'], unique: true },
    { columns: ['certificateNumber'], unique: true },
    { columns: ['generatedAt'] },
  ]
}
