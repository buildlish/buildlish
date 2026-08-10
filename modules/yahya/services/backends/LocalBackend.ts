import * as fs from 'fs/promises'
import * as path from 'path'
import * as crypto from 'crypto'

/**
 * LocalBackend — filesystem-backed artifact storage.
 *
 * Layout:
 *   .buildlish/artifacts/<tenantId>/<branchId>/<path>
 *
 * One file on disk per (artifact, version) combo isn't worth the
 * IO — the artifact body lives in the DB, and the local backend
 * mirrors the head only. Promotion is a separate flow that
 * writes to the REAL source tree (modules/<m>/...) and is
 * deliberately NOT this backend's job.
 *
 * The backend's purpose: give Vite a stable file path to import,
 * so the dev server can serve preview bundles via its existing
 * resolver. Without this, every preview rebuild would round-trip
 * through the DB; with it, esbuild reads from disk like any
 * other source file.
 *
 * Auto-prunes on a 7-day idle clock. Safe because nothing reads
 * these files except the bundler — losing the cache just means
 * the next preview re-materialises from the DB.
 */
export interface ArtifactWriteInput {
  tenantId: string
  branchId: string | null
  artifactId: string
  artifactPath: string
  body: string
}

export interface ArtifactReadResult {
  filePath: string
  body: string
  bytesWritten: number
}

export class LocalBackend {
  private root: string

  constructor(opts?: { root?: string }) {
    this.root = opts?.root ?? path.resolve(process.cwd(), '.buildlish/artifacts')
  }

  /**
   * Write the artifact body to the mirrored filesystem location.
   * Returns the absolute path so the bundler can import it
   * directly. Idempotent — writing the same body twice is a
   * no-op.
   */
  async write(input: ArtifactWriteInput): Promise<ArtifactReadResult> {
    const filePath = this.pathFor(input)
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    // Compare with what's already on disk to avoid a needless
    // mtime bump (Vite + chokidar watchers re-trigger on any
    // write, even when content is identical).
    let existing: string | null = null
    try { existing = await fs.readFile(filePath, 'utf8') } catch { existing = null }
    if (existing !== input.body) {
      await fs.writeFile(filePath, input.body, 'utf8')
    }
    return {
      filePath,
      body: input.body,
      bytesWritten: Buffer.byteLength(input.body, 'utf8'),
    }
  }

  async read(input: { tenantId: string; branchId: string | null; artifactId: string; artifactPath: string }): Promise<string | null> {
    try {
      return await fs.readFile(this.pathFor(input), 'utf8')
    } catch {
      return null
    }
  }

  async remove(input: { tenantId: string; branchId: string | null; artifactId: string; artifactPath: string }): Promise<void> {
    try {
      await fs.unlink(this.pathFor(input))
    } catch {
      /* tolerate */
    }
  }

  /** Hash a body — exposed so callers can short-circuit re-bundles. */
  static sha256(body: string): string {
    return crypto.createHash('sha256').update(body).digest('hex')
  }

  /**
   * Layout: `<root>/<tenantId>/<branchId or _no_branch>/<artifactId>/<basename>`
   *
   * Including the artifactId in the path avoids collisions when
   * two artifacts share the same path (different branches, same
   * file) — the basename alone wouldn't be unique.
   */
  private pathFor(input: { tenantId: string; branchId: string | null; artifactId: string; artifactPath: string }): string {
    const branch = input.branchId || '_no_branch'
    const safePath = input.artifactPath.replace(/\.\./g, '_').replace(/^\/+/, '')
    return path.join(this.root, input.tenantId, branch, input.artifactId, safePath)
  }
}
