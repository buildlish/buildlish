import { BaseModel, Model } from '@buildlish/core'

/**
 * Artifact — a single file Yahya (or a human via build-mode) is
 * editing. Lives detached from the on-disk module tree until
 * promoted, so the AI can iterate without touching real source.
 *
 * One artifact = one file. A multi-file change is N artifacts
 * sharing the same `branchId`.
 *
 * Storage flow:
 *   1. write()    → row created here (head version recorded)
 *   2. bundle()   → PreviewBundler reads body + walks imports
 *   3. preview    → iframe loads bundle URL → renders
 *   4. typecheck  → TypeChecker reads body + deps → diagnostics
 *   5. test       → TestRunner reads body + sibling test files
 *   6. promote()  → PromotionGate writes body to filesystem
 *                    AND archives the artifact
 *
 * The `body` column holds the CURRENT head. History lives in
 * `artifact_versions` (one row per save). Keeps the hot path
 * simple while preserving full undo.
 *
 * `kind` mirrors the file extension — drives the bundler's
 * loader pick (TSX uses jsx-runtime, TS doesn't, JSON gets
 * stringified, etc.).
 */
@Model({
  tableName: 'yahya_artifacts',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A file under Yahya\'s authorship — code, view JSON, markdown, migrations.',
    module: 'yahya',
    nameField: 'path',
    summaryFields: ['kind', 'status', 'branchId', 'authorRef'],
  },
})
export class Artifact extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Repo-relative path the artifact would land at on promotion.
     *  Example: 'modules/crm/components/MyWidget.tsx'. */
    path: { type: 'string', length: 500, required: true },

    /** File kind — drives loader + syntax-highlighter pick. */
    kind: {
      type: 'enum',
      enumName: 'yahya_artifact_kind',
      enum: ['ts', 'tsx', 'js', 'jsx', 'json', 'md', 'sql', 'css', 'html', 'yaml'],
      required: true,
    },

    /** Current head content. ArtifactVersion holds history. */
    body: { type: 'text', required: true },
    /** SHA256 of body — cheap dedupe + change-detection. */
    bodyHash: { type: 'string', length: 64 },

    /** Branch grouping — agent runs go into a branch like
     *  `agent/yahya-2026-05-30-add-widget`. Promoting a branch
     *  promotes all its artifacts as one unit. */
    branchId: {
      type: 'uuid',
      reference: { table: 'yahya_artifact_branches', onDelete: 'SET NULL' },
    },

    status: {
      type: 'enum',
      enumName: 'yahya_artifact_status',
      enum: ['draft', 'preview', 'review', 'approved', 'promoted', 'rejected', 'archived'],
      default: 'draft',
    },

    /** 'agent:<code>' for AI authors, 'user:<id>' for humans. */
    authorRef: { type: 'string', length: 100 },

    /** Which AiRun produced this artifact (when AI-authored).
     *  Lets us follow the artifact back to the prompt + tool
     *  calls that generated it for debugging. */
    aiRunId: { type: 'uuid' },

    /** Cached unified diff vs. the committed source on disk.
     *  Recomputed on save by the indexer; null when there's no
     *  committed source (new file). */
    diffAgainstSource: { type: 'text' },

    /** Free-form notes the agent can stash — "why I made this
     *  change", "consider these alternatives". Surfaced in the
     *  review UI. */
    rationale: { type: 'text' },

    /** Last preview-bundler error message if bundling failed —
     *  rendered inline in the editor as a red banner. */
    lastBundleError: { type: 'text' },
    lastBundleAt: { type: 'datetime' },

    /** Last typecheck diagnostic count — drives the file-tree
     *  badge ("3 errors"). Detail lives in
     *  artifact_versions.diagnostics for the latest version. */
    typeErrorCount: { type: 'integer', default: 0 },

    /** Last test-run pass/fail counts. */
    testPassCount: { type: 'integer', default: 0 },
    testFailCount: { type: 'integer', default: 0 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['path', 'branchId'] },
    { columns: ['branchId'] },
    { columns: ['status'] },
    { columns: ['authorRef'] },
  ]
}
