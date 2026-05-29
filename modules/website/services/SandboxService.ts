/**
 * SandboxService — E2B-backed live preview sandbox (Bolt.new / v0 style).
 *
 * Lifecycle:
 *   1. createForProject(projectId)        — spin up an E2B sandbox running Node 20
 *   2. materialize(sandboxId, files)      — write project files into /home/user/app
 *   3. startDev(sandboxId)                — `pnpm install && pnpm dev` inside
 *   4. publicUrl(sandboxId)               — return the proxied https URL E2B exposes
 *   5. patchFile(sandboxId, path, body)   — incremental edit + HMR
 *   6. destroy(sandboxId)                 — stop the sandbox
 *
 * Runtime config:
 *   - process.env.E2B_API_KEY — required to actually talk to E2B
 *   - When unset, the service falls back to a stub that logs but doesn't error,
 *     so the rest of the system stays functional in dev environments without E2B.
 */

import { logger } from '@buildlish/core'
import { WebSandbox } from '../models/WebSandbox.model'
import { WebPreviewSession } from '../models/WebPreviewSession.model'
import { WebPage } from '../models/WebPage.model'
import { WebNode } from '../models/WebNode.model'

// ── Types ──

export interface SandboxFile {
  path: string
  content: string
}

export interface SandboxRecord {
  id: string
  externalId: string | null
  provider: string
  status: string
  previewUrl: string | null
  devUrl: string | null
  projectId: string
}

export interface CreateSandboxOptions {
  projectId: string
  name?: string
  template?: 'base' | 'nextjs' | 'node-20'
  ttlSeconds?: number
  companyId?: string
}

// ── E2B adapter ──
//
// Loaded lazily so the module can be imported even when @e2b/sdk is not installed.
// In production, install with: pnpm add @e2b/code-interpreter

type E2BSandboxHandle = {
  id: string
  files: {
    write: (entries: { path: string; data: string }[]) => Promise<void>
    read?: (path: string) => Promise<string>
  }
  commands: {
    run: (cmd: string, opts?: { background?: boolean; envs?: Record<string, string>; timeoutMs?: number }) => Promise<{ stdout: string; stderr: string; exitCode: number }>
  }
  getHost: (port: number) => Promise<string> | string
  kill: () => Promise<void>
}

interface E2BModule {
  Sandbox: {
    create(opts?: { template?: string; envs?: Record<string, string>; timeoutMs?: number }): Promise<E2BSandboxHandle>
    connect?(id: string): Promise<E2BSandboxHandle>
  }
}

let cachedE2B: E2BModule | null = null
let e2bImportFailed = false

async function loadE2B(): Promise<E2BModule | null> {
  if (cachedE2B) return cachedE2B
  if (e2bImportFailed) return null
  try {
    // Optional dependency — bracket-import keeps bundlers happy when missing
    const mod = await import('@e2b/code-interpreter' as never).catch(() => null)
    if (!mod) {
      e2bImportFailed = true
      return null
    }
    cachedE2B = mod as unknown as E2BModule
    return cachedE2B
  } catch {
    e2bImportFailed = true
    return null
  }
}

/**
 * Resolve the E2B API key via the central SecretsService (scope hierarchy:
 * user → project → company → system) and fall back to the env var. Falls back
 * to env-only when @buildlish/module-secrets is not loaded.
 */
async function resolveE2BKey(ctx: { companyId?: string; userId?: string; projectId?: string }): Promise<string | null> {
  try {
    const mod = await import('@buildlish/module-secrets' as never).catch(() => null) as any
    if (mod?.SecretsService) {
      return await mod.SecretsService.get('e2b.api_key', {
        ...ctx,
        moduleCode: 'website',
        fallbackEnv: 'E2B_API_KEY',
      })
    }
  } catch { /* fall through */ }
  return process.env.E2B_API_KEY ?? null
}

// ── Service ──

const NEXT_PORT = 3000
const DEFAULT_TEMPLATE = process.env.E2B_TEMPLATE || 'base'

export class SandboxService {
  /**
   * Create a sandbox for the given project. Returns immediately with status
   * 'starting'; readiness is reported by polling the WebSandbox row.
   */
  static async createForProject(opts: CreateSandboxOptions): Promise<SandboxRecord> {
    const row: any = await WebSandbox.create({
      name: opts.name ?? `sandbox-${opts.projectId.slice(0, 8)}`,
      provider: 'e2b',
      template: opts.template ?? DEFAULT_TEMPLATE,
      status: 'starting',
      ttlSeconds: opts.ttlSeconds ?? 3600,
      lastActivityAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + (opts.ttlSeconds ?? 3600) * 1000).toISOString(),
      projectId: opts.projectId,
      companyId: opts.companyId ?? null,
    })

    // Spin up in the background — the route returns the row immediately
    void this.bootSandbox(row.id, opts).catch((err) => {
      logger.error(`Sandbox boot failed for ${row.id}`, err)
    })

    return this.toRecord(row)
  }

  private static async bootSandbox(sandboxRowId: string, opts: CreateSandboxOptions): Promise<void> {
    const apiKey = await resolveE2BKey({ companyId: opts.companyId, projectId: opts.projectId })
    if (!apiKey) {
      logger.warn(`E2B API key not found in SecretsService or env — sandbox ${sandboxRowId} will fail.`)
      await WebSandbox.update(sandboxRowId, {
        status: 'failed',
        error: 'E2B API key not found. Add a Secret with code "e2b.api_key" (scope=company or system) OR set the E2B_API_KEY env var.',
      })
      return
    }
    const e2b = await loadE2B()
    if (!e2b) {
      await WebSandbox.update(sandboxRowId, {
        status: 'failed',
        error: '@e2b/code-interpreter is not installed. Run `pnpm add @e2b/code-interpreter` in modules/website.',
      })
      return
    }

    try {
      const sb = await e2b.Sandbox.create({
        template: opts.template ?? DEFAULT_TEMPLATE,
        timeoutMs: (opts.ttlSeconds ?? 3600) * 1000,
        envs: {
          E2B_API_KEY: apiKey,
        },
      })

      // Materialize an empty Next.js skeleton — subsequent materialize() calls overlay it
      await this.writeSkeleton(sb)

      // Install + start dev server in the background
      void sb.commands.run('cd /home/user/app && pnpm install --silent && pnpm dev', {
        background: true,
        envs: { PORT: String(NEXT_PORT) },
      }).catch(() => {})

      const host = await Promise.resolve(sb.getHost(NEXT_PORT))
      const url = host.startsWith('http') ? host : `https://${host}`

      await WebSandbox.update(sandboxRowId, {
        externalId: sb.id,
        status: 'ready',
        previewUrl: url,
        devUrl: url,
        lastActivityAt: new Date().toISOString(),
      })
    } catch (err: any) {
      logger.error('E2B sandbox boot failed', err)
      await WebSandbox.update(sandboxRowId, {
        status: 'failed',
        error: err?.message ?? String(err),
      })
    }
  }

  /**
   * Materialize project pages + components into the sandbox.
   * Pulls every page's WebNode tree and writes them as `app/<slug>/page.tsx` files
   * along with a single `lib/renderer.tsx` that knows how to render a node tree.
   */
  static async materialize(sandboxRowId: string): Promise<void> {
    const row: any = await WebSandbox.findById(sandboxRowId)
    if (!row) throw new Error(`Sandbox ${sandboxRowId} not found`)
    if (row.status !== 'ready' && row.status !== 'busy') {
      throw new Error(`Sandbox ${sandboxRowId} is not ready (status=${row.status})`)
    }

    const e2b = await loadE2B()
    if (!e2b || !row.externalId) throw new Error('E2B not available')
    const sb = await (e2b.Sandbox.connect ? e2b.Sandbox.connect(row.externalId) : null)
    if (!sb) throw new Error('Cannot connect to running sandbox')

    const pages: any[] = await WebPage.findAll({
      where: { projectId: row.projectId, status: 'published' },
      limit: 500,
    })

    const files: { path: string; data: string }[] = []
    for (const page of pages) {
      const nodes = await WebNode.findAll({ where: { pageId: page.id }, limit: 5000 })
      const segment = page.isHomepage ? '' : `/${page.slug}`
      files.push({
        path: `/home/user/app/app${segment}/page.tsx`,
        data: this.pageStub(page, nodes),
      })
    }
    files.push({ path: '/home/user/app/lib/render-tree.tsx', data: RENDER_TREE_SRC })

    await sb.files.write(files)
    await WebSandbox.update(sandboxRowId, {
      lastActivityAt: new Date().toISOString(),
      snapshotHash: this.hashFiles(files.map((f) => f.path + f.data)),
    })
  }

  /** Apply a single file patch and let Next.js HMR pick it up. */
  static async patchFile(sandboxRowId: string, filePath: string, content: string): Promise<void> {
    const row: any = await WebSandbox.findById(sandboxRowId)
    if (!row?.externalId) throw new Error('Sandbox not ready')
    const e2b = await loadE2B()
    if (!e2b) throw new Error('E2B not available')
    const sb = await (e2b.Sandbox.connect ? e2b.Sandbox.connect(row.externalId) : null)
    if (!sb) throw new Error('Cannot connect to sandbox')
    await sb.files.write([{ path: filePath, data: content }])
    await WebSandbox.update(sandboxRowId, { lastActivityAt: new Date().toISOString() })
  }

  /** Destroy the sandbox and mark the row terminal. */
  static async destroy(sandboxRowId: string): Promise<void> {
    const row: any = await WebSandbox.findById(sandboxRowId)
    if (!row) return
    if (row.externalId) {
      const e2b = await loadE2B()
      if (e2b) {
        try {
          const sb = await (e2b.Sandbox.connect ? e2b.Sandbox.connect(row.externalId) : null)
          if (sb) await sb.kill()
        } catch {
          /* sandbox already gone */
        }
      }
    }
    await WebSandbox.update(sandboxRowId, { status: 'destroyed' })
  }

  /** Open a preview session for a user/page against an existing sandbox. */
  static async openSession(input: {
    sandboxId: string
    pageId?: string
    userId?: string
    projectId: string
    companyId?: string
  }): Promise<any> {
    const session: any = await WebPreviewSession.create({
      sandboxId: input.sandboxId,
      pageId: input.pageId ?? null,
      userId: input.userId ?? null,
      projectId: input.projectId,
      companyId: input.companyId ?? null,
      status: 'active',
      channelId: `studio:${input.sandboxId}:${Date.now().toString(36)}`,
      lastActivityAt: new Date().toISOString(),
    })
    return session
  }

  // ── helpers ──

  private static toRecord(row: any): SandboxRecord {
    return {
      id: row.id,
      externalId: row.externalId ?? null,
      provider: row.provider,
      status: row.status,
      previewUrl: row.previewUrl ?? null,
      devUrl: row.devUrl ?? null,
      projectId: row.projectId,
    }
  }

  private static async writeSkeleton(sb: E2BSandboxHandle): Promise<void> {
    await sb.files.write([
      { path: '/home/user/app/package.json', data: SKELETON_PACKAGE_JSON },
      { path: '/home/user/app/next.config.mjs', data: SKELETON_NEXT_CONFIG },
      { path: '/home/user/app/tsconfig.json', data: SKELETON_TSCONFIG },
      { path: '/home/user/app/app/layout.tsx', data: SKELETON_LAYOUT },
      { path: '/home/user/app/app/page.tsx', data: SKELETON_HOME },
      { path: '/home/user/app/lib/render-tree.tsx', data: RENDER_TREE_SRC },
      { path: '/home/user/app/app/globals.css', data: SKELETON_CSS },
    ])
  }

  private static pageStub(page: any, nodes: any[]): string {
    const json = JSON.stringify({ rootNodeId: page.rootNodeId, nodes }).replace(/</g, '\\u003c')
    return `import { renderTree } from '@/lib/render-tree'
const PAGE = ${json} as const
export const metadata = { title: ${JSON.stringify(page.name)} }
export default function Page() {
  return <main>{renderTree(PAGE.nodes as any, PAGE.rootNodeId as any)}</main>
}
`
  }

  private static hashFiles(parts: string[]): string {
    // Lightweight FNV-1a — good enough for change detection
    let h = 0x811c9dc5
    for (const s of parts) {
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i)
        h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0
      }
    }
    return h.toString(16)
  }
}

// ── Skeleton files written into every new sandbox ──

const SKELETON_PACKAGE_JSON = JSON.stringify(
  {
    name: 'buildlish-preview',
    private: true,
    scripts: { dev: 'next dev', build: 'next build', start: 'next start' },
    dependencies: { next: '15.0.0', react: '19.0.0', 'react-dom': '19.0.0' },
  },
  null,
  2,
)

const SKELETON_NEXT_CONFIG = `/** @type {import('next').NextConfig} */
const nextConfig = { reactStrictMode: false }
export default nextConfig
`

const SKELETON_TSCONFIG = JSON.stringify(
  {
    compilerOptions: {
      target: 'ES2017', lib: ['dom', 'dom.iterable', 'esnext'], allowJs: true,
      skipLibCheck: true, strict: false, noEmit: true, esModuleInterop: true,
      module: 'esnext', moduleResolution: 'bundler', resolveJsonModule: true,
      isolatedModules: true, jsx: 'preserve', plugins: [{ name: 'next' }],
      paths: { '@/*': ['./*'] },
    },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx'],
    exclude: ['node_modules'],
  },
  null,
  2,
)

const SKELETON_LAYOUT = `import './globals.css'
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>)
}
`

const SKELETON_HOME = `export default function Home() {
  return (<main style={{padding:48}}><h1>Buildlish preview</h1><p>Materialize a project to populate this page.</p></main>)
}
`

const SKELETON_CSS = `html,body{margin:0;padding:0;font-family:system-ui,sans-serif;}*{box-sizing:border-box;}`

// Tiny client-safe tree renderer injected into the sandbox.
const RENDER_TREE_SRC = `'use client'
import { createElement, Fragment } from 'react'

type Node = {
  id: string; nodeType: string; tag?: string; textContent?: string; blockCode?: string;
  parentId?: string|null; classes?: string[]; styles?: any; props?: Record<string, unknown>;
  children?: Node[]; sortOrder?: number; hidden?: boolean;
}

function buildTree(flat: Node[]) {
  const byId = new Map<string, Node & { children: Node[] }>()
  for (const n of flat) byId.set(n.id, { ...n, children: [] })
  const roots: (Node & { children: Node[] })[] = []
  for (const n of byId.values()) {
    if (n.parentId && byId.has(n.parentId)) byId.get(n.parentId)!.children.push(n)
    else roots.push(n)
  }
  const sortFn = (a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  for (const n of byId.values()) n.children.sort(sortFn)
  roots.sort(sortFn)
  return { roots, byId }
}

const ALLOWED = new Set(['div','section','article','main','header','footer','nav','p','span','a','h1','h2','h3','h4','h5','h6','ul','ol','li','img','button','input','form','label','figure'])

function renderNode(node: any): any {
  if (!node || node.hidden) return null
  if (node.nodeType === 'text') return node.textContent ?? null
  const tag = ALLOWED.has((node.tag ?? 'div').toLowerCase()) ? node.tag.toLowerCase() : 'div'
  const classes = Array.isArray(node.classes) ? node.classes.join(' ') : undefined
  const props = { ...(node.props ?? {}), className: classes, 'data-wn': node.id }
  if (['img','input','br','hr'].includes(tag)) return createElement(tag, props)
  return createElement(tag, props, node.children?.map((c: any) => createElement(Fragment, { key: c.id }, renderNode(c))))
}

export function renderTree(flat: Node[], rootId?: string|null) {
  const { roots, byId } = buildTree(flat)
  const root = rootId ? byId.get(rootId) : roots[0]
  return root ? renderNode(root) : null
}
`
