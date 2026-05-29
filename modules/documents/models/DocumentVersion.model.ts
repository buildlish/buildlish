import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentVersion — immutable byte-level snapshot of a Document. New
 * uploads append a new row; Document.currentVersionId is updated.
 *
 *   - Sha256 is the dedup key — re-uploading the exact same file links
 *     to the existing version row, no storage waste.
 *   - `thumbnailStatus` borrowed from Odoo so the UI can render a
 *     placeholder while a worker generates the preview.
 *   - Encryption-at-rest declared on the row, so a tenant can carry a
 *     mix of provider-managed and customer-KMS files without surprise.
 */
@Model({
  tableName: 'doc_document_versions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentVersion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    documentId: { type: 'uuid', required: true, reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },
    versionNumber: { type: 'integer', required: true },

    // ─── Storage ────────────────────────────────────────────────────
    storageProvider: {
      type: 'enum',
      enumName: 'doc_storage_provider_enum',
      enum: ['s3', 'gcs', 'azure_blob', 'r2', 'local_fs', 'supabase_storage', 'external_url', 'data_uri'],
      required: true,
      default: 's3',
    },
    storagePath: { type: 'string', required: true, length: 1000 },
    storageBucket: { type: 'string', length: 200 },
    storageRegion: { type: 'string', length: 60 },
    storageEtag: { type: 'string', length: 200 },

    fileName: { type: 'string', length: 300 },
    fileSize: { type: 'bigint', required: true },
    mimeType: { type: 'string', length: 100 },
    fileExtension: { type: 'string', length: 20 },
    sha256: { type: 'string', length: 100 },
    md5: { type: 'string', length: 100 },

    // ─── Encryption at rest ────────────────────────────────────────
    encryptionKind: {
      type: 'enum',
      enumName: 'doc_encryption_kind_enum',
      enum: ['none', 'provider_managed', 'customer_managed_kms', 'client_side'],
      default: 'provider_managed',
    },
    cipherKeyId: { type: 'string', length: 100 },

    // ─── Preview / derivatives ─────────────────────────────────────
    thumbnailPath: { type: 'string', length: 1000 },
    thumbnailStatus: {
      type: 'enum',
      enumName: 'doc_thumbnail_status_enum',
      enum: ['none', 'pending', 'generating', 'present', 'error', 'unsupported'],
      default: 'none',
    },
    pdfPath: { type: 'string', length: 1000 },                                  // PDF derivative for non-PDF originals
    previewExtractedAt: { type: 'datetime' },

    // ─── Origin ─────────────────────────────────────────────────────
    uploadedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    uploadedFromIp: { type: 'string', length: 60 },
    uploadedFromUserAgent: { type: 'string', length: 500 },
    uploadChannel: {
      type: 'enum',
      enumName: 'doc_upload_channel_enum',
      enum: ['web_upload', 'mobile_capture', 'email_attach', 'api', 'request_portal', 'sync_external'],
      default: 'web_upload',
    },
    changeNote: { type: 'string', length: 500 },

    // ─── Signing (when this version is a signed package) ───────────
    signatureRef: { type: 'string', length: 200 },
    signedAt: { type: 'datetime' },
    signedByUserIds: { type: 'jsonb' },
    signatureProvider: { type: 'string', length: 60 },                          // 'docusign','adobe_sign','zoho_sign'

    isCurrent: { type: 'boolean', default: false, required: true },
    expiresAt: { type: 'datetime' },                                            // retention-purge eligibility
  }

  static indexes = [
    { columns: ['documentId', 'versionNumber'] },
    { columns: ['documentId', 'isCurrent'] },
    { columns: ['sha256'] },
    { columns: ['thumbnailStatus'] },
    { columns: ['expiresAt'] },
  ]
}
