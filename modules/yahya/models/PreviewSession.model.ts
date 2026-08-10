import { BaseModel, Model } from '@buildlish/core'

/**
 * PreviewSession — a live preview the user has open right now.
 *
 * One row per (artifact, browser tab). Lets the gateway:
 *   • Stream console / network / errors back to the right tab
 *     via the existing websocket bridge
 *   • Cache bundler output for the session (re-bundle only on
 *     code change, not on every component render)
 *   • Garbage-collect bundles when the tab closes
 *
 * The `entryPath` says which artifact is the entry point — for
 * a single-file component preview it's the artifact itself; for
 * a multi-file scenario (preview a new module with its own
 * model + view + skill) it's the module's index.
 */
@Model({
  tableName: 'yahya_preview_sessions',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
})
export class PreviewSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Owning artifact OR branch — at least one must be set. */
    artifactId: {
      type: 'uuid',
      reference: { table: 'yahya_artifacts', onDelete: 'CASCADE' },
    },
    branchId: {
      type: 'uuid',
      reference: { table: 'yahya_artifact_branches', onDelete: 'CASCADE' },
    },

    /** Entry path — which artifact in the branch is the "main"
     *  one the preview renders. Empty for single-artifact sessions. */
    entryPath: { type: 'string', length: 500 },

    /** Render mode — drives the iframe template:
     *
     *    component  — wrap the export default in a React mount
     *    view       — render via the existing ViewRenderer
     *    module     — full module shell (route + sidebar + view)
     *    raw        — load the bundle as-is, no React harness
     *    test       — show only the test results, no UI
     */
    renderMode: {
      type: 'enum',
      enumName: 'yahya_preview_mode',
      enum: ['component', 'view', 'module', 'raw', 'test'],
      default: 'component',
    },

    /** Mock data the preview uses — props for component, record
     *  data for view, etc. Editable inline so the user can poke
     *  at edge cases without leaving the preview pane. */
    props: { type: 'jsonb' },

    /** Cached bundle hash — `PreviewBundler` only rebuilds when
     *  the artifact's bodyHash differs from this. */
    lastBundleHash: { type: 'string', length: 64 },
    lastBundleSize: { type: 'integer' },
    lastBundleAt: { type: 'datetime' },

    /** Owning user — only they can stream console for this session. */
    userId: { type: 'uuid' },

    /** When the session was last seen (heartbeat from the iframe).
     *  Sessions stale for > 1h get GC'd by the cleanup job. */
    lastSeenAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['artifactId'] },
    { columns: ['branchId'] },
    { columns: ['userId'] },
    { columns: ['lastSeenAt'] },
  ]
}
