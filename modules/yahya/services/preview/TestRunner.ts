import { logger } from '@buildlish/core'
import { Artifact } from '../../models/Artifact.model'
import { ArtifactStore } from '../ArtifactStore'
import { PreviewBundler } from './PreviewBundler'

/**
 * TestRunner — execute an artifact's tests in a sandboxed Node
 * worker and surface the results.
 *
 * Test discovery is convention-based:
 *   • If the artifact path is `Foo.tsx`, we look for `Foo.test.ts(x)`
 *     among its branch siblings.
 *   • If the artifact IS a `.test.ts(x)`, we run it directly.
 *
 * We use Node's built-in `node:test` runner via a small wrapper
 * that:
 *   1. Bundles the test file using PreviewBundler (so branch
 *      imports resolve)
 *   2. Writes the bundle to a temp file
 *   3. Spawns a child node process with `--test` to run it
 *   4. Parses TAP output
 *
 * This avoids taking a hard dep on Vitest while giving users a
 * real-feeling test loop. When Vitest IS installed in the
 * workspace, we prefer it — easier to read output and supports
 * @vitest/ui for the rare debug session.
 */
export interface TestResult {
  pass: number
  fail: number
  skip: number
  durationMs: number
  tests: Array<{
    name: string
    file?: string
    status: 'pass' | 'fail' | 'skip'
    durationMs?: number
    error?: { message: string; stack?: string }
  }>
  stdout?: string
  stderr?: string
  /** True when no test file was found — distinct from "tests
   *  failed". Lets the UI render "no tests" vs. "all green". */
  noTests?: boolean
}

export class TestRunner {
  static async runForArtifact(artifactId: string, tenantId: string): Promise<TestResult> {
    const started = Date.now()
    const artifact: any = await (Artifact as any).findById(artifactId).catch(() => null)
    if (!artifact) {
      return this.empty(started, 'Artifact not found')
    }

    // Find the test artifact (might be the artifact itself).
    const testArtifact = await this.locateTestArtifact(artifact)
    if (!testArtifact) {
      return { ...this.empty(started), noTests: true }
    }

    // Bundle the test file so esbuild resolves imports.
    const bundler = new PreviewBundler({ store: new ArtifactStore() })
    const bundle = await bundler.bundleArtifact(testArtifact.id, tenantId)
    if (bundle.errors.length > 0) {
      return {
        ...this.empty(started),
        fail: 1,
        tests: [{ name: 'bundle', status: 'fail', error: { message: bundle.errors[0].message } }],
        stderr: bundle.errors.map((e) => `${e.file ?? ''}:${e.line ?? '?'}: ${e.message}`).join('\n'),
      }
    }

    try {
      const { runBundleInWorker } = await import('./testWorker.js')
      const result = await runBundleInWorker(bundle.bundle, { timeoutMs: 10_000 })
      return {
        ...result,
        durationMs: Date.now() - started,
      }
    } catch (err: any) {
      logger.warn?.('[TestRunner] worker run failed: ' + (err?.message || err))
      return {
        ...this.empty(started),
        fail: 1,
        tests: [{ name: 'runner', status: 'fail', error: { message: err?.message || String(err) } }],
        stderr: err?.stack ?? String(err),
      }
    }
  }

  // ── helpers ────────────────────────────────────────────────────

  private static async locateTestArtifact(artifact: any): Promise<any | null> {
    if (artifact.path.endsWith('.test.ts') || artifact.path.endsWith('.test.tsx')) {
      return artifact
    }
    // Look on the same branch for `<basename>.test.<ext>`.
    const m = artifact.path.match(/(.+?)(\.tsx?|\.jsx?)?$/)
    const base = m?.[1] ?? artifact.path
    const candidates = [`${base}.test.ts`, `${base}.test.tsx`]
    const rows: any[] = await (Artifact as any).findAll({
      where: { branchId: artifact.branchId ?? null }, limit: 200,
    } as any).catch(() => [])
    for (const r of rows) {
      if (candidates.some((c) => r.path.endsWith(c))) return r
    }
    return null
  }

  private static empty(started: number, _reason?: string): TestResult {
    return {
      pass: 0, fail: 0, skip: 0,
      durationMs: Date.now() - started,
      tests: [],
    }
  }
}
