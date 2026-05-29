import { BaseModel, Model } from '@buildlish/core'

/**
 * Tracks per-module schema migrations. One row per `(module, name)`. The
 * runner consults this table at install/upgrade time to skip already-
 * applied migrations and to record new ones. `checksum` lets us detect
 * when a migration file's contents change after it was applied — a sign
 * the developer mutated history rather than authoring a new migration.
 */
@Model({
  tableName: 'module_migrations',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
})
export class ModuleMigration extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Module that owns this migration
    module: { type: 'string', required: true, length: 50 },

    // File name, e.g. "001-add-status-column.sql" — unique per module
    name: { type: 'string', required: true, length: 200 },

    // Module version this migration was first introduced in
    version: { type: 'string', length: 20 },

    // SHA-256 of the file's contents at apply time — drift detection
    checksum: { type: 'string', length: 64 },

    // 'sql' (raw SQL) or 'ts' (TypeScript module exporting `up`/`down`)
    kind: {
      type: 'enum',
      enumName: 'module_migration_kind_enum',
      enum: ['sql', 'ts'],
      default: 'sql',
    },

    // 'pending' rows are written before execution; 'applied' on success;
    // 'failed' on error so the operator can see what blocked the install.
    status: {
      type: 'enum',
      enumName: 'module_migration_status_enum',
      enum: ['pending', 'applied', 'failed'],
      default: 'pending',
    },

    // Error message if status='failed'
    error: { type: 'text' },

    appliedAt: { type: 'datetime' },
    durationMs: { type: 'integer' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['module'] },
    { columns: ['module', 'name'], unique: true },
    { columns: ['status'] },
  ]
}
