import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentAccessGrant — share a document outside its normal ACL: with
 * a specific user, partner, role, or via an unguessable public link.
 *
 * Also covers Document*Folder* sharing via `scopeKind='folder'` so a
 * "shared with this partner" workspace is one row.
 *
 * Better than Odoo's `documents.share`:
 *   - Per-grant download cap + view cap.
 *   - Per-grant watermark text and password/OTP gate.
 *   - Allowed-domains list for "only @vendor.com users via this link".
 *   - First-class state machine vs Odoo's boolean active.
 */
@Model({
  tableName: 'doc_document_access_grants',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentAccessGrant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    scopeKind: {
      type: 'enum',
      enumName: 'doc_access_grant_scope_kind_enum',
      enum: ['document', 'folder', 'request', 'type_all_docs'],
      required: true,
      default: 'document',
    },
    documentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },
    folderId: { type: 'uuid', reference: { table: 'doc_folders', field: 'id', onDelete: 'CASCADE' } },
    requestId: { type: 'uuid', reference: { table: 'doc_requests', field: 'id', onDelete: 'CASCADE' } },
    typeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'CASCADE' } },

    grantKind: {
      type: 'enum',
      enumName: 'doc_access_grant_kind_enum',
      enum: ['public_link', 'specific_user', 'specific_partner', 'specific_email', 'role', 'company', 'partner_portal'],
      required: true,
    },

    granteeUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    granteePartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    granteeEmail: { type: 'string', length: 300 },
    granteeRoleId: { type: 'uuid', reference: { table: 'acl_roles', field: 'id', onDelete: 'SET NULL' } },

    // ─── Public link details ───────────────────────────────────────
    publicToken: { type: 'string', length: 120, unique: true },
    publicShortLink: { type: 'string', length: 60 },
    publicUrl: { type: 'string', length: 500 },

    // ─── Permissions ────────────────────────────────────────────────
    canView: { type: 'boolean', default: true },
    canDownload: { type: 'boolean', default: true },
    canUpload: { type: 'boolean', default: false },                             // for upload-to-folder links
    canComment: { type: 'boolean', default: false },
    canReshare: { type: 'boolean', default: false },
    canRequestSignature: { type: 'boolean', default: false },
    canManageRequest: { type: 'boolean', default: false },                      // for request portal accomplices

    // ─── Constraints ────────────────────────────────────────────────
    expiresAt: { type: 'datetime' },
    maxViews: { type: 'integer' },
    maxDownloads: { type: 'integer' },
    passwordHash: { type: 'string', length: 200 },
    requiresOtpEmail: { type: 'boolean', default: false },
    requires2fa: { type: 'boolean', default: false },
    watermarkText: { type: 'string', length: 200 },
    allowedDomains: { type: 'jsonb' },                                          // ['vendor.com']
    allowedIpCidrs: { type: 'jsonb' },                                          // ['203.0.113.0/24']

    // ─── Usage ──────────────────────────────────────────────────────
    viewCount: { type: 'integer', default: 0 },
    downloadCount: { type: 'integer', default: 0 },
    firstAccessedAt: { type: 'datetime' },
    lastAccessedAt: { type: 'datetime' },
    lastAccessedFromIp: { type: 'string', length: 60 },
    lastAccessedFromUserAgent: { type: 'string', length: 500 },

    state: {
      type: 'enum',
      enumName: 'doc_access_grant_state_enum',
      enum: ['active', 'expired', 'revoked', 'maxed_out', 'paused'],
      required: true,
      default: 'active',
    },
    revokedAt: { type: 'datetime' },
    revokedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    revocationReason: { type: 'string', length: 300 },

    createdByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['scopeKind', 'state'] },
    { columns: ['documentId', 'state'] },
    { columns: ['folderId', 'state'] },
    { columns: ['requestId', 'state'] },
    { columns: ['publicToken'], unique: true },
    { columns: ['granteeUserId'] },
    { columns: ['granteePartnerId'] },
    { columns: ['expiresAt'] },
  ]
}
