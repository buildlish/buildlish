import { BaseModel, Model } from '@buildlish/core'

/**
 * Per-user, per-record bookmark. Backs the ★ Favourite button in
 * the form sidebar. Polymorphic like MailFollower — one row maps
 * a (user, model, record) triple, so a user's "starred" list is a
 * single SELECT WHERE user_id = ? and the sidebar's "is starred?"
 * check is a single row lookup on the unique index.
 *
 * We use `record_favourites` (plural, snake_case) to match Buildlish's
 * table-naming convention, and mirror MailFollower's field naming
 * so the two tables can share a fetch helper on the client.
 */
@Model({
  tableName: 'record_favourites',
  timestamps: true,
  softDelete: false,
  audit: false,
  // Multi-tenant: yes — a favourite belongs to the tenant the user
  // is currently signed into. Prevents leaks across workspaces when
  // the same physical user has accounts in multiple tenants.
  multiTenant: true,
})
export class RecordFavourite extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Polymorphic owner — matches MailFollower's convention so both
    // tables can be filtered by the same (model, record_id) tuple.
    model:     { type: 'string', required: true, length: 100 },
    record_id: { type: 'string', required: true, length: 100 },

    user_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },
  }

  static indexes = [
    // Unique per (user, model, record) — a user can only favourite a
    // given record once. Also serves as the fast lookup path.
    { columns: ['user_id', 'model', 'record_id'], unique: true },
    // "Show me a record's total favourite count" and "who favourited
    // this?" both come from the (model, record_id) prefix.
    { columns: ['model', 'record_id'] },
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'user_id' },
  }
}
