import { logger } from '@buildlish/core'
import { Artifact } from '../models/Artifact.model'
import { ArtifactVersion } from '../models/ArtifactVersion.model'
import { LocalBackend } from './backends/LocalBackend'

/**
 * ArtifactStore — single facade for read/write/version artifacts.
 *
 * Three responsibilities:
 *   1. Persist the artifact row (DB) + mirror to disk (Local)
 *      so Vite + the PreviewBundler can read it as a real file.
 *   2. Append a new ArtifactVersion on every write — append-only
 *      history powers time-travel + undo.
 *   3. Maintain the artifact's `bodyHash` so the bundler can
 *      cheaply detect "did anything actually change?" before
 *      re-bundling.
 *
 * The DB is the source of truth; the filesystem is a cache that
 * can be nuked at any time without data loss. Promotion (writing
 * to the real `modules/` tree) is a different service —
 * PromotionGate — because it has different security + review
 * semantics.
 */
export interface WriteArtifactInput {
  artifactId?: string                 // omit to create
  path: string
  kind: string
  body: string
  branchId?: string | null
  authorRef: string
  aiRunId?: string | null
  rationale?: string
  message?: string                    // commit-style message for the version
  tenantId: string
}

export interface WriteArtifactResult {
  artifact: any
  versionId: string
  bodyHash: string
  filePath: string
}

export class ArtifactStore {
  private backend: LocalBackend

  constructor(opts?: { backend?: LocalBackend }) {
    this.backend = opts?.backend ?? new LocalBackend()
  }

  /**
   * Write an artifact. Creates the row on first call, otherwise
   * updates the head + appends a version. Idempotent on body
   * (writing the same body twice produces no new version).
   */
  async write(input: WriteArtifactInput): Promise<WriteArtifactResult> {
    const bodyHash = LocalBackend.sha256(input.body)
    let artifact: any

    if (input.artifactId) {
      artifact = await (Artifact as any).findById(input.artifactId).catch(() => null)
    }
    if (!artifact) {
      // Look up by (path, branchId) — uniqueness is enforced soft.
      const rows: any[] = await (Artifact as any).findAll({
        where: {
          path: input.path,
          branchId: input.branchId ?? null,
        },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(rows) && rows.length > 0) artifact = rows[0]
    }

    // Idempotency — same hash, same head, no new version.
    if (artifact && artifact.bodyHash === bodyHash) {
      const fsResult = await this.backend.write({
        tenantId: input.tenantId,
        branchId: artifact.branchId ?? null,
        artifactId: artifact.id,
        artifactPath: artifact.path,
        body: input.body,
      })
      return { artifact, versionId: '', bodyHash, filePath: fsResult.filePath }
    }

    if (!artifact) {
      artifact = await (Artifact as any).create({
        path: input.path,
        kind: input.kind,
        body: input.body,
        bodyHash,
        branchId: input.branchId ?? null,
        status: 'draft',
        authorRef: input.authorRef,
        aiRunId: input.aiRunId ?? null,
        rationale: input.rationale,
      })
    } else {
      await (Artifact as any).update(artifact.id, {
        body: input.body,
        bodyHash,
        kind: input.kind,
        authorRef: input.authorRef,
        aiRunId: input.aiRunId ?? null,
        rationale: input.rationale ?? artifact.rationale,
      })
      artifact = await (Artifact as any).findById(artifact.id)
    }

    // Append a new version row.
    const lastSeq = await this.lastSequence(artifact.id)
    const version: any = await (ArtifactVersion as any).create({
      artifactId: artifact.id,
      sequence: lastSeq + 1,
      body: input.body,
      bodyHash,
      authorRef: input.authorRef,
      aiRunId: input.aiRunId ?? null,
      message: input.message,
    })

    // Mirror to disk for the bundler.
    const fsResult = await this.backend.write({
      tenantId: input.tenantId,
      branchId: artifact.branchId ?? null,
      artifactId: artifact.id,
      artifactPath: artifact.path,
      body: input.body,
    })
    return { artifact, versionId: version.id, bodyHash, filePath: fsResult.filePath }
  }

  /** Read an artifact's current head from the DB. */
  async read(artifactId: string): Promise<any | null> {
    return await (Artifact as any).findById(artifactId).catch(() => null)
  }

  /**
   * Reconstruct the artifact's file path on the local cache —
   * the bundler imports through this. Triggers a write-to-disk
   * if the cache file is missing.
   */
  async resolveLocalPath(artifact: any, tenantId: string): Promise<string> {
    // Try to ensure-on-read so the bundler never sees a stale
    // miss after a `.buildlish` wipe.
    const result = await this.backend.write({
      tenantId,
      branchId: artifact.branchId ?? null,
      artifactId: artifact.id,
      artifactPath: artifact.path,
      body: artifact.body,
    })
    return result.filePath
  }

  /** List artifacts on a branch. Returns rows sorted by path. */
  async listByBranch(branchId: string): Promise<any[]> {
    const rows: any[] = await (Artifact as any).findAll({
      where: { branchId }, limit: 500,
    } as any).catch(() => [])
    return rows.sort((a, b) => String(a.path).localeCompare(String(b.path)))
  }

  /** Diagnostic patch — record typecheck / test results on the
   *  version that ran. */
  async recordDiagnostics(versionId: string, diagnostics: any[], counts: { errors: number }): Promise<void> {
    try {
      await (ArtifactVersion as any).update(versionId, { diagnostics })
      const v: any = await (ArtifactVersion as any).findById(versionId)
      if (v?.artifactId) {
        await (Artifact as any).update(v.artifactId, { typeErrorCount: counts.errors })
      }
    } catch (err) {
      logger.warn?.('[ArtifactStore] recordDiagnostics failed: ' + (err as any)?.message)
    }
  }

  async recordTestResult(versionId: string, testResult: { pass: number; fail: number; durationMs: number; tests: any[] }): Promise<void> {
    try {
      await (ArtifactVersion as any).update(versionId, { testResult })
      const v: any = await (ArtifactVersion as any).findById(versionId)
      if (v?.artifactId) {
        await (Artifact as any).update(v.artifactId, {
          testPassCount: testResult.pass,
          testFailCount: testResult.fail,
        })
      }
    } catch (err) {
      logger.warn?.('[ArtifactStore] recordTestResult failed: ' + (err as any)?.message)
    }
  }

  // ── helpers ────────────────────────────────────────────────────

  private async lastSequence(artifactId: string): Promise<number> {
    const rows: any[] = await (ArtifactVersion as any).findAll({
      where: { artifactId }, limit: 1, orderBy: 'sequence desc',
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? (rows[0].sequence ?? 0) : 0
  }
}
