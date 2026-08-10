import { BaseModel, Model } from '@buildlish/core'

/**
 * ArtifactVersion — append-only history of an artifact's body.
 *
 * Every successful `Artifact.write()` inserts a row here BEFORE
 * updating the artifact's current head. Lets the build mode
 * offer time-travel ("revert this change") without storing the
 * full file in every git commit.
 *
 * Diagnostics + test results are pinned to the version that
 * produced them — so when you scroll back through history, the
 * red squiggles in the editor reflect THAT version, not the head.
 */
@Model({
  tableName: 'yahya_artifact_versions',
  acl: true,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
})
export class ArtifactVersion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    artifactId: {
      type: 'uuid',
      required: true,
      reference: { table: 'yahya_artifacts', onDelete: 'CASCADE' },
    },

    /** Monotonic per artifact — 1, 2, 3 … so the UI doesn't have
     *  to sort by timestamp. */
    sequence: { type: 'integer', required: true },

    body: { type: 'text', required: true },
    bodyHash: { type: 'string', length: 64 },

    authorRef: { type: 'string', length: 100 },
    aiRunId: { type: 'uuid' },

    /** Snapshot of the type-checker / linter output for THIS
     *  version. Each: { line, col, severity, message, source }.
     *  Lets users see "this version had 3 errors" in the timeline. */
    diagnostics: { type: 'jsonb' },

    /** Test result snapshot. { pass: N, fail: N, durationMs, tests: [...] } */
    testResult: { type: 'jsonb' },

    /** Optional commit-style message for the version. */
    message: { type: 'string', length: 200 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['artifactId', 'sequence'], unique: true },
    { columns: ['artifactId'] },
    { columns: ['createdAt'] },
  ]
}
