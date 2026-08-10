import * as path from 'path'
import { logger } from '@buildlish/core'
import { Artifact } from '../../models/Artifact.model'
import { ArtifactStore } from '../ArtifactStore'

/**
 * PreviewBundler — produce a runnable ESM bundle from an
 * artifact (or set of artifacts on the same branch).
 *
 * We lazy-import `esbuild` so workspaces that never enter build
 * mode don't pay the dep weight at boot. esbuild is the only
 * production-quality JS bundler with a sub-200ms cold start
 * for module-sized inputs, which keeps the preview "live".
 *
 * Resolution strategy:
 *   1. Bare imports starting with `@buildlish/` resolve against
 *      `node_modules` like any other workspace package — that
 *      gives the preview real access to the gateway's models +
 *      services + ToolRegistry.
 *   2. Relative imports `./Foo` are looked up first in the SAME
 *      branch's artifacts (so a multi-file new module sees its
 *      own siblings) then on disk (so customizations of existing
 *      modules can reference existing files).
 *   3. Lucide / React / etc. resolve from node_modules.
 *
 * Output:
 *   { bundle: string, sourceMap: string, dependencies: string[],
 *     externals: string[], errors: BundleError[], durationMs: number }
 *
 * The bundle is ESM with React + ReactDOM marked external so the
 * iframe-side runtime can provide them (small bundle, single
 * React tree per session).
 */
export interface BundleResult {
  bundle: string
  sourceMap?: string
  dependencies: string[]
  externals: string[]
  errors: Array<{ message: string; file?: string; line?: number; column?: number }>
  warnings: Array<{ message: string; file?: string; line?: number; column?: number }>
  durationMs: number
  hash: string
}

const DEFAULT_EXTERNALS = [
  'react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime',
  'lucide-react',
]

export class PreviewBundler {
  private store: ArtifactStore

  constructor(opts?: { store?: ArtifactStore }) {
    this.store = opts?.store ?? new ArtifactStore()
  }

  /**
   * Bundle a single artifact (and any sibling artifacts on the
   * same branch it imports).
   */
  async bundleArtifact(artifactId: string, tenantId: string): Promise<BundleResult> {
    const started = Date.now()
    const artifact: any = await (Artifact as any).findById(artifactId).catch(() => null)
    if (!artifact) {
      return this.errorResult(started, `Artifact ${artifactId} not found`)
    }

    let esbuild: any
    try {
      // @ts-ignore — optional dev dep; loaded only when build mode active
      esbuild = await import('esbuild')
    } catch {
      return this.errorResult(started, 'esbuild is not installed. Add `esbuild` to the workspace devDependencies to use the preview engine.')
    }

    const entryPath = await this.store.resolveLocalPath(artifact, tenantId)
    const branchArtifacts = artifact.branchId
      ? await this.store.listByBranch(artifact.branchId)
      : [artifact]
    const resolverPlugin = this.makeResolverPlugin(branchArtifacts, tenantId)

    try {
      const result = await esbuild.build({
        entryPoints: [entryPath],
        bundle: true,
        format: 'esm',
        platform: 'browser',
        target: 'es2020',
        jsx: 'automatic',
        jsxDev: false,
        external: DEFAULT_EXTERNALS,
        sourcemap: 'inline',
        write: false,
        absWorkingDir: process.cwd(),
        plugins: [resolverPlugin],
        // Skip esbuild's own define/replace — too much magic for
        // a preview, keeps bundles boring + predictable.
        logLevel: 'silent',
        metafile: true,
      })

      const out = result.outputFiles?.[0]
      if (!out) {
        return this.errorResult(started, 'esbuild produced no output')
      }
      const code = out.text

      const deps = result.metafile?.inputs
        ? Object.keys(result.metafile.inputs)
        : []

      return {
        bundle: code,
        sourceMap: undefined,
        dependencies: deps,
        externals: DEFAULT_EXTERNALS,
        errors: (result.errors ?? []).map((e: any) => ({
          message: e.text,
          file: e.location?.file,
          line: e.location?.line,
          column: e.location?.column,
        })),
        warnings: (result.warnings ?? []).map((w: any) => ({
          message: w.text,
          file: w.location?.file,
          line: w.location?.line,
          column: w.location?.column,
        })),
        durationMs: Date.now() - started,
        hash: artifact.bodyHash || '',
      }
    } catch (err: any) {
      // esbuild throws on hard errors instead of returning them
      // in `result.errors` — surface the first parseable one.
      const errors = Array.isArray(err?.errors) && err.errors.length > 0
        ? err.errors.map((e: any) => ({
            message: e.text,
            file: e.location?.file,
            line: e.location?.line,
            column: e.location?.column,
          }))
        : [{ message: err?.message || String(err) }]
      return {
        bundle: '',
        dependencies: [],
        externals: DEFAULT_EXTERNALS,
        errors,
        warnings: [],
        durationMs: Date.now() - started,
        hash: artifact.bodyHash || '',
      }
    }
  }

  // ── internals ──────────────────────────────────────────────────

  /**
   * Plugin that resolves:
   *   • `./*` relative imports against branch siblings first
   *   • `@buildlish/*` against node_modules (Node default)
   *   • Anything else against node_modules
   *
   * Branch sibling resolution: when artifact A imports `./B`, we
   * look up B by `path` ending in `B.ts(x)` or `B/index.ts` on
   * the same branch. If found, materialize to disk and let
   * esbuild load it like normal. If not, fall through to disk.
   */
  private makeResolverPlugin(branchArtifacts: any[], tenantId: string) {
    const store = this.store
    const byBasename = new Map<string, any>()
    for (const a of branchArtifacts) {
      const base = path.basename(a.path)
      byBasename.set(base, a)
      // Index without extension too — `./Foo` should match `Foo.tsx`.
      const noExt = base.replace(/\.[^.]+$/, '')
      byBasename.set(noExt, a)
    }
    return {
      name: 'yahya-branch-resolver',
      setup(build: any) {
        build.onResolve({ filter: /^\.\.?\// }, async (args: any) => {
          const requested = args.path.replace(/\.\.?\//, '')
          const basename = path.basename(requested)
          // Try basename, basename.tsx, basename.ts in order.
          const candidates = [basename, `${basename}.tsx`, `${basename}.ts`, `${basename}/index.tsx`, `${basename}/index.ts`]
          for (const c of candidates) {
            const hit = byBasename.get(c) || byBasename.get(c.replace(/\.tsx?$/, ''))
            if (hit) {
              const filePath = await store.resolveLocalPath(hit, tenantId)
              return { path: filePath }
            }
          }
          // Fall back to esbuild's default resolution on disk.
          return null
        })
      },
    }
  }

  private errorResult(started: number, message: string): BundleResult {
    logger.warn?.(`[PreviewBundler] ${message}`)
    return {
      bundle: '',
      dependencies: [],
      externals: DEFAULT_EXTERNALS,
      errors: [{ message }],
      warnings: [],
      durationMs: Date.now() - started,
      hash: '',
    }
  }
}
