import { BaseModel, Model } from '@buildlish/core'

/**
 * TenantEncryptionKey — envelope-encryption DEK metadata.
 *
 * One row per tenant per active key version. The DEK itself is stored
 * wrapped (AES-256-GCM under the process KEK from `ENCRYPTION_KEY`)
 * — losing the DB row alone never reveals plaintext, and rotating
 * the KEK in env requires re-wrapping every row in this table (one
 * shot, doable as a maintenance script).
 *
 * Rotation:
 *   • `version` increments. The latest active key encrypts new writes.
 *   • Old keys stay queryable (status='retired') so existing
 *     ciphertext continues to decrypt. The ciphertext header carries
 *     the key version, so the service knows which row to unwrap.
 *   • Re-encryption-in-place is a separate batch job — not required
 *     for a rotation to be effective for new data.
 */
@Model({
  tableName: 'tenant_encryption_keys',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,        // tenantId is a column; the table itself is platform-wide
  acl: false,
})
export class TenantEncryptionKey extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    tenantId: { type: 'uuid', required: true },
    version: { type: 'integer', required: true, default: 1 },

    // Wrapped DEK (base64). Decrypted at runtime with the process KEK.
    wrappedDek: { type: 'text', required: true },
    /** Algorithm identifier — wire-format prefix tag so we can swap to
     *  other AEAD primitives without a column migration. */
    algorithm: { type: 'string', length: 40, default: 'aes-256-gcm' },

    status: {
      type: 'enum',
      enumName: 'tenant_encryption_key_status_enum',
      enum: ['active', 'retired', 'compromised'],
      default: 'active',
    },
    rotatedAt: { type: 'timestamptz' },
    notes: { type: 'text' },
  }

  static indexes = [
    // Lookup pattern: "the active key for this tenant" + "version N for this tenant"
    { columns: ['tenantId', 'status'], name: 'idx_tek_tenant_status' },
    { columns: ['tenantId', 'version'], unique: true, name: 'uq_tek_tenant_version' },
  ]
}
