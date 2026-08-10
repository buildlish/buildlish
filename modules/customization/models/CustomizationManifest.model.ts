import { BaseModel, Model } from '@buildlish/core'

/**
 * CustomizationManifest — persistent storage for the no-code UI
 * customization layer (see modules/web/core/customization). Each row is
 * one manifest containing a JSON array of operations
 * (replace / extend / classOverride / slot / propsOverride / hide / styleVar)
 * that get applied to the ComponentRegistry at app boot.
 *
 * Scoping resolution (priority asc, higher wins):
 *   module:    50  · default per module
 *   tenant:   100  · tenant-wide
 *   company:  300  · per-company override
 *   role:     500  · per-role override
 *   user:    1000  · per-user override
 *
 * Frontend fetches via GET /api/v1/customization_manifests.
 */
@Model({
  tableName: 'customization_manifests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CustomizationManifest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Stable code for export/import round-trip and drift detection.
    // Two packs with the same code in the same tenant collide on
    // upsert — that's deliberate so re-importing a Git-tracked pack
    // file refreshes the existing row instead of duplicating.
    code: { type: 'string', length: 120 },

    // Semver of the pack itself — bumped when the operations list
    // changes. Used to skip re-apply when nothing has moved.
    packVersion: { type: 'string', length: 32, default: '1.0.0' },

    // Path/URL the pack was imported from, if any. Drift detection
    // diffs `operations` against the file at this location and warns
    // when the DB has been edited out from under the source of truth.
    sourceFile: { type: 'string', length: 500 },

    // Manifest schema version — for future migrations of the
    // operations format itself.
    schemaVersion: { type: 'integer', default: 2 },

    // Resolution priority — higher overrides lower
    priority: { type: 'integer', default: 100, required: true },

    // Whether this manifest is currently applied
    active: { type: 'boolean', default: true },

    // Scope: any subset can be set. NULL = applies to all in that dimension.
    scopeTenantId:  { type: 'uuid' },
    scopeCompanyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    scopeUserId:    { type: 'uuid', reference: { table: 'users',     field: 'id', onDelete: 'CASCADE' } },
    scopeRoleId:    { type: 'uuid', reference: { table: 'roles',     field: 'id', onDelete: 'CASCADE' } },
    scopeModuleCode:{ type: 'string', length: 80 },

    // The operations array (CustomizationOp[]) — full JSON manifest
    operations: { type: 'jsonb', required: true, default: '[]' },

    // Optional tags for filtering in the UI
    tags: { type: 'jsonb' },

    // Optional source — where this manifest came from (export, AI, manual, etc.)
    source: { type: 'enum', enumName: 'customization_source_enum', enum: ['manual', 'imported', 'ai_generated', 'template'], default: 'manual' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['active'] },
    { columns: ['priority'] },
    { columns: ['scopeTenantId'] },
    { columns: ['scopeCompanyId'] },
    { columns: ['scopeUserId'] },
    { columns: ['scopeRoleId'] },
    { columns: ['scopeModuleCode'] },
    { columns: ['code'] },
  ]
}
