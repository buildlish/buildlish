import { BaseModel, Model } from '@buildlish/core'

/**
 * Universal version log for any "versionable" resource in the platform.
 *
 * One row per significant lifecycle event on a resource:
 *   • Module installed/upgraded/uninstalled/restored
 *   • Record created/updated/deleted/restored (when its model opts in)
 *   • View/menu/action/config edited
 *
 * The snapshot column captures the *complete* state at that point in
 * time, which is what makes rollback possible without replaying diffs.
 * This is intentionally distinct from `audit_trails` — that table stores
 * field-level *diffs* for compliance (who changed what), while this
 * table stores *full state* for restore (return to a prior version).
 *
 * Standard conventions:
 *   • `resourceType` follows the pattern `{kind}` for singletons
 *     (`module`) or `record:{table}` for per-row entities
 *     (`record:crm_leads`).
 *   • `versionNumber` is monotonic per (resourceType, resourceId).
 *   • `parentVersionId` lets us model branching/forking later — the
 *     current implementation always sets it to the previous version,
 *     but a `branch` column reserves room for non-linear histories.
 */
@Model({
  tableName: 'resource_versions',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false, // The version log cannot version itself
  multiTenant: false,
})
export class ResourceVersion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What kind of resource (module, record:crm_leads, view, config, ...)
    resourceType: { type: 'string', required: true, length: 100 },

    // The specific resource's identifier (module code, record UUID, view id)
    resourceId: { type: 'string', required: true, length: 200 },

    // Monotonic version number per (resourceType, resourceId). Starts at 1.
    versionNumber: { type: 'integer', required: true, default: 1 },

    // What happened. The enum is intentionally broad so the same table
    // can carry both module-lifecycle events and record-lifecycle events.
    action: {
      type: 'enum',
      enumName: 'resource_version_action_enum',
      enum: [
        'created',
        'updated',
        'deleted',
        'restored',
        'installed',
        'upgraded',
        'uninstalled',
        'rolled_back',
        'branched',
        'merged',
      ],
      required: true,
    },

    // Full state at this version. Subset that's enough to reconstruct.
    snapshot: { type: 'jsonb' },

    // Optional diff against the previous version — computed lazily by
    // VersionService.diff() and cached here on first request so the UI
    // doesn't re-diff every time the history tab opens.
    diff: { type: 'jsonb' },

    // Semver / numeric version of the underlying resource where it
    // makes sense (modules track this; records typically don't).
    semver: { type: 'string', length: 32 },

    // Free-form summary — for modules this is "1.0.0 → 2.0.0", for
    // records it's the changeset description if the writer provided one.
    summary: { type: 'string', length: 500 },

    // Who triggered this version
    actorUserId: { type: 'uuid' },
    actorName: { type: 'string', length: 200 },

    // Branch name — defaults to 'main'. Reserved for Phase 3 branching.
    branch: { type: 'string', length: 100, default: 'main' },

    // Pointer to the prior version in this branch (for the timeline)
    parentVersionId: { type: 'uuid' },

    // Arbitrary context — for modules: dependencies, migrations applied,
    // backup path. For records: HTTP context, source route, etc.
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['resourceType', 'resourceId'], name: 'idx_rv_resource' },
    { columns: ['resourceType', 'resourceId', 'versionNumber'], unique: true, name: 'idx_rv_resource_version' },
    { columns: ['action'] },
    { columns: ['actorUserId'] },
    { columns: ['createdAt'] },
  ]
}
