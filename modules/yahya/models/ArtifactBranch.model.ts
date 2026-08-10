import { BaseModel, Model } from '@buildlish/core'

/**
 * ArtifactBranch — a named group of artifacts that get promoted
 * together.
 *
 * Mental model: a git branch, scoped to the Yahya artifact tree.
 * When Yahya plans a multi-file change ("add a WhatsApp campaign
 * feature"), the planner creates a branch and every generated
 * artifact gets the same `branchId`. Promotion is per-branch —
 * partial promotion is allowed but rare.
 *
 * Branches stay viewable after promotion so the audit trail
 * survives ("show me everything Yahya did last Tuesday").
 */
@Model({
  tableName: 'yahya_artifact_branches',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class ArtifactBranch extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Branch name. Auto-generated like 'agent/yahya-2026-05-30-foo'
     *  for AI branches; user-friendly for human-created. */
    name: { type: 'string', length: 200, unique: true, required: true },
    summary: { type: 'string', length: 300 },

    /** Lifecycle. `promoted` means every artifact in the branch
     *  was committed to source; `rejected` means the user trashed
     *  the whole branch. */
    status: {
      type: 'enum',
      enumName: 'yahya_branch_status',
      enum: ['open', 'review', 'promoted', 'rejected', 'archived'],
      default: 'open',
    },

    /** Source kind — 'agent' branches came from a single AiRun;
     *  'user' from an explicit "new branch" action. */
    source: {
      type: 'enum',
      enumName: 'yahya_branch_source',
      enum: ['agent', 'user', 'extension', 'migration'],
      default: 'agent',
    },

    /** When `source='agent'`, which AiRun started this branch. */
    aiRunId: { type: 'uuid' },

    /** Who authored / owns the branch. */
    ownerId: { type: 'uuid' },

    /** When the branch was promoted. */
    promotedAt: { type: 'datetime' },

    /** Cached counts so the branch row in the UI can render the
     *  badge ('5 files, 2 with errors') without joining. */
    artifactCount: { type: 'integer', default: 0 },
    artifactsWithErrors: { type: 'integer', default: 0 },

    /** Free-text discussion notes. */
    notes: { type: 'text' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['status'] },
    { columns: ['ownerId'] },
  ]
}
