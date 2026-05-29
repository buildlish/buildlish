import { BaseModel, Model } from '@buildlish/core'

/**
 * EInvoiceCertificate — the signing certificate / API credential
 * issued by the tax authority (ZATCA CSID, Peppol AP credentials,
 * SDI cert, ETA token).
 *
 *   - Private key is KMS-encrypted at rest; we never serve it
 *     unencrypted to the API layer.
 *   - `phase` covers ZATCA's two phases (generation/integration) and
 *     similar staged rollouts elsewhere.
 *   - Expiry tracking + rotation: `replacedByCertificateId` chains
 *     renewals so old envelopes still reference the cert they were
 *     signed with.
 */
@Model({
  tableName: 'acc_einvoice_certificates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EInvoiceCertificate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },

    standard: {
      type: 'enum',
      enumName: 'acc_einvoice_standard_enum',
      enum: ['zatca', 'peppol', 'fatturapa', 'egypt_eta', 'india_irp', 'mexico_cfdi', 'malaysia_lhdn', 'singapore_inrev', 'eu_pdf_signed', 'custom'],
      required: true,
    },
    phase: {
      type: 'enum',
      enumName: 'acc_einvoice_phase_enum',
      enum: ['phase_1_generation', 'phase_2_integration', 'sandbox', 'production'],
      default: 'production',
    },

    countryCode: { type: 'string', length: 2 },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Identity (denorm from cert for fast display) ──────────────
    issuerName: { type: 'string', length: 300 },
    subjectName: { type: 'string', length: 300 },
    serialNumber: { type: 'string', length: 200 },
    fingerprintSha256: { type: 'string', length: 200 },

    // ─── Keys / credentials ────────────────────────────────────────
    certificatePem: { type: 'text' },                                                            // public cert
    privateKeyCipher: { type: 'text' },                                                          // KMS-encrypted
    cipherKeyId: { type: 'string', length: 100 },
    cryptographicStampId: { type: 'string', length: 300 },                                       // ZATCA CSID
    apiCredentialsCipher: { type: 'text' },                                                       // KMS-encrypted credentials json (Peppol AP login etc.)

    // ─── Validity ──────────────────────────────────────────────────
    issuedAt: { type: 'datetime' },
    notBefore: { type: 'datetime' },
    notAfter: { type: 'datetime' },
    renewalReminderAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'acc_einvoice_cert_state_enum',
      enum: ['draft', 'csr_generated', 'pending_authority', 'active', 'expiring_soon', 'expired', 'revoked', 'replaced', 'archived'],
      required: true,
      default: 'draft',
    },

    replacesCertificateId: { type: 'uuid', reference: { table: 'acc_einvoice_certificates', field: 'id', onDelete: 'SET NULL' } },
    replacedByCertificateId: { type: 'uuid', reference: { table: 'acc_einvoice_certificates', field: 'id', onDelete: 'SET NULL' } },

    // ─── Endpoints ──────────────────────────────────────────────────
    apiEndpoint: { type: 'string', length: 500 },
    portalUrl: { type: 'string', length: 500 },

    metadata: { type: 'jsonb' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['standard', 'state'] },
    { columns: ['companyId', 'state'] },
    { columns: ['notAfter'] },
    { columns: ['fingerprintSha256'] },
  ]
}
