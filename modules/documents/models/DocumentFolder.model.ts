import { BaseModel, Model } from '@buildlish/core'

/**
 * DocumentFolder — hierarchical org. Generic; no module-specific kinds.
 *
 * Unlike Odoo's documents.document with type='folder' (folders are
 * documents too), we keep folders separate — simpler queries, no
 * recursive joins to check "is this row a folder or a file?".
 *
 * Folders carry default access level + retention; new documents created
 * inside inherit them unless overridden.
 */
@Model({
  tableName: 'doc_folders',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DocumentFolder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80 },
    name: { type: 'string', required: true, length: 200 },
    slug: { type: 'string', length: 200 },
    description: { type: 'text' },

    parentId: { type: 'uuid', reference: { table: 'doc_folders', field: 'id', onDelete: 'SET NULL' } },
    parentPath: { type: 'string', length: 2000 },
    sequence: { type: 'integer', default: 100 },

    folderKind: {
      type: 'enum',
      enumName: 'doc_folder_kind_enum',
      enum: ['general', 'inbox', 'archive', 'shared_with_partner', 'workspace', 'system', 'requests'],
      default: 'general',
    },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 20 },
    coverImageUrl: { type: 'string', length: 500 },

    // ─── Polymorphic scope (optional — folder belongs to one record) ─
    relatedModel: { type: 'string', length: 100 },                              // e.g. 'hr_employees', 'contacts'
    relatedRecordId: { type: 'uuid' },                                          // when set, this folder is *the* doc bucket for that record

    // ─── Defaults inherited by documents inside ────────────────────
    defaultRetentionDays: { type: 'integer' },
    defaultAccessLevel: {
      type: 'enum',
      enumName: 'doc_access_level_enum',
      enum: ['private', 'team', 'company', 'partner_shared', 'public_link'],
      default: 'team',
    },
    defaultDocumentTypeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },

    // ─── Counters (cached) ─────────────────────────────────────────
    documentCount: { type: 'integer', default: 0 },
    subfolderCount: { type: 'integer', default: 0 },
    totalSizeBytes: { type: 'bigint', default: '0' },

    isReadOnly: { type: 'boolean', default: false },
    isSystem: { type: 'boolean', default: false },
    isFavorited: { type: 'boolean', default: false },                           // per-tenant flag; per-user favorites use jsonb favoritedByUserIds
    favoritedByUserIds: { type: 'jsonb' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['parentId', 'sequence'] },
    { columns: ['relatedModel', 'relatedRecordId'] },
    { columns: ['folderKind'] },
    { columns: ['slug'] },
  ]
}
