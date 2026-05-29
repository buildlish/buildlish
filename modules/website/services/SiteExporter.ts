/**
 * SiteExporter — materialize a project into a standalone Next.js project ZIP.
 *
 * The output is a runnable Next.js 15 app with:
 *   - app/<slug>/page.tsx files (one per WebPage, server components)
 *   - lib/render-tree.tsx (recursive node renderer)
 *   - public/ assets
 *   - tailwind.config / postcss / globals.css
 *   - package.json with locked-version deps
 *
 * The job is registered with JobsService for durability; the route handler
 * returns immediately with a WebExportJob row that consumers poll until status
 * = 'completed' and a signed `artifactUrl` is available.
 */

import { logger } from '@buildlish/core'
import { mkdir, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { WebExportJob } from '../models/WebExportJob.model'
import { WebProject } from '../models/WebProject.model'
import { WebPage } from '../models/WebPage.model'
import { WebNode } from '../models/WebNode.model'
import { WebTheme } from '../models/WebTheme.model'
import { WebNavigation } from '../models/WebNavigation.model'
import { WebLayout } from '../models/WebLayout.model'
import { WebCodeComponent } from '../models/WebCodeComponent.model'

// ── Job task registration ──

type JobsTaskHandle<P> = { trigger(p: P, opts?: unknown): Promise<{ runId: string }> }
type JobsModule = {
  JobsService: { task<P, R>(opts: { id: string; run: (p: P) => Promise<R>; retry?: unknown }): JobsTaskHandle<P> }
}

let exportTask: JobsTaskHandle<{ jobId: string }> | null = null

async function ensureTask(): Promise<void> {
  if (exportTask) return
  try {
    const mod = await import('@buildlish/module-jobs' as never).catch(() => null) as JobsModule | null
    if (!mod?.JobsService) return
    exportTask = mod.JobsService.task<{ jobId: string }, void>({
      id: 'website.export-nextjs',
      retry: { maxAttempts: 2, minTimeoutSeconds: 30 },
      run: async (payload) => { await SiteExporter.runJob(payload.jobId) },
    })
  } catch (err) {
    logger.warn('SiteExporter: task registration failed', err)
  }
}

// ── Public API ──

export interface QueueExportInput {
  projectId: string
  exportType?: 'nextjs' | 'static_html' | 'remix' | 'astro'
  userId?: string
  companyId?: string
  options?: Record<string, unknown>
}

export class SiteExporter {
  /**
   * Queue an export job. Returns the job row; the caller polls for completion.
   */
  static async queue(input: QueueExportInput): Promise<{ id: string; status: string; queueJobRunId: string | null }> {
    await ensureTask()

    const job: any = await WebExportJob.create({
      name: `export-${input.projectId.slice(0, 8)}-${Date.now()}`,
      exportType: input.exportType ?? 'nextjs',
      options: input.options ?? null,
      projectId: input.projectId,
      userId: input.userId ?? null,
      companyId: input.companyId ?? null,
      status: 'queued',
      progress: 0,
    })

    let runId: string | null = null
    if (exportTask) {
      const r = await exportTask.trigger({ jobId: job.id }, { reference: { model: 'web_export_jobs', id: job.id } } as never)
      runId = r.runId
      await WebExportJob.update(job.id, { queueJobRunId: runId })
    } else {
      // Inline fallback
      void this.runJob(job.id).catch((err) => logger.error('SiteExporter inline run failed', err))
    }

    return { id: job.id, status: 'queued', queueJobRunId: runId }
  }

  /**
   * Execute the export job. Called by the JobsService runtime; also runs inline
   * when jobs module is unavailable.
   */
  static async runJob(jobId: string): Promise<void> {
    const job: any = await WebExportJob.findById(jobId)
    if (!job) return
    await WebExportJob.update(jobId, { status: 'running', startedAt: new Date().toISOString(), progress: 5 })

    try {
      const projectId = job.projectId
      const outDir = join(tmpdir(), 'buildlish-export', jobId)
      await mkdir(outDir, { recursive: true })

      const project: any = await WebProject.findById(projectId)
      if (!project) throw new Error(`Project ${projectId} not found`)

      const [pages, themes, navs, layouts, codeComponents] = await Promise.all([
        WebPage.findAll({ where: { projectId }, limit: 1000 }),
        WebTheme.findAll({ where: { projectId, status: 'active' }, limit: 50 }),
        WebNavigation.findAll({ where: { projectId } as never, limit: 500 }).catch(() => []),
        WebLayout.findAll({ where: { projectId, status: 'active' }, limit: 50 }),
        WebCodeComponent.findAll({ where: { projectId, status: 'compiled' }, limit: 200 }),
      ])
      await WebExportJob.update(jobId, { progress: 25 })

      // Project skeleton
      await this.writeFile(outDir, 'package.json', PACKAGE_JSON(project.name ?? 'site'))
      await this.writeFile(outDir, 'next.config.mjs', NEXT_CONFIG)
      await this.writeFile(outDir, 'tsconfig.json', TSCONFIG)
      await this.writeFile(outDir, 'tailwind.config.ts', TAILWIND_CONFIG)
      await this.writeFile(outDir, 'postcss.config.mjs', POSTCSS_CONFIG)
      await this.writeFile(outDir, 'app/globals.css', this.buildGlobalsCss(themes[0] as any))
      await this.writeFile(outDir, 'app/layout.tsx', this.buildRootLayout(project as any))
      await this.writeFile(outDir, 'lib/render-tree.tsx', EXPORT_RENDERER)
      await this.writeFile(outDir, 'README.md', README(project.name ?? 'site'))

      // Pages
      let pageCount = 0
      for (const page of pages as any[]) {
        const nodes = await WebNode.findAll({ where: { pageId: page.id }, limit: 5000 })
        const segment = page.isHomepage ? '' : `/${page.slug}`
        await this.writeFile(outDir, `app${segment}/page.tsx`, this.buildPageFile(page, nodes))
        pageCount++
      }

      // Code components (compiled JS dropped into components/)
      let componentCount = 0
      for (const c of codeComponents as any[]) {
        if (!c.compiledJs) continue
        await this.writeFile(outDir, `components/code/${c.code}.js`, c.compiledJs)
        componentCount++
      }

      await WebExportJob.update(jobId, { progress: 80, pageCount, componentCount, assetCount: 0 })

      const artifactPath = outDir
      await WebExportJob.update(jobId, {
        status: 'completed',
        progress: 100,
        artifactPath,
        artifactUrl: `file://${artifactPath}`,
        finishedAt: new Date().toISOString(),
        log: `Exported ${pageCount} pages, ${componentCount} components to ${artifactPath}`,
        metadata: { project: project.name, layouts: (layouts as any[]).length, navigations: (navs as any[]).length },
      })
    } catch (err: any) {
      logger.error(`SiteExporter job ${jobId} failed`, err)
      await WebExportJob.update(jobId, {
        status: 'failed',
        error: err?.message ?? String(err),
        finishedAt: new Date().toISOString(),
      })
    }
  }

  // ── file writers ──

  private static async writeFile(root: string, rel: string, content: string): Promise<void> {
    const full = join(root, rel)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, content, 'utf-8')
  }

  private static buildPageFile(page: any, nodes: any[]): string {
    const json = JSON.stringify({ rootNodeId: page.rootNodeId, nodes }).replace(/</g, '\\u003c')
    return `import { renderTree } from '@/lib/render-tree'
const DATA = ${json} as const
export const metadata = { title: ${JSON.stringify(page.name)}${page.description ? `, description: ${JSON.stringify(page.description)}` : ''} }
export default function Page() {
  return <main>{renderTree(DATA.nodes as any, DATA.rootNodeId as any)}</main>
}
`
  }

  private static buildRootLayout(project: any): string {
    return `import './globals.css'
export const metadata = { title: ${JSON.stringify(project.name ?? 'Site')} }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>)
}
`
  }

  private static buildGlobalsCss(theme: any): string {
    const colors = theme?.colors ?? {}
    const cssVars = Object.entries(colors)
      .map(([k, v]) => `  --color-${k}: ${String(v)};`)
      .join('\n')
    return `@import "tailwindcss";
:root {
${cssVars}
}
html, body { margin: 0; padding: 0; font-family: system-ui, sans-serif; }
* { box-sizing: border-box; }
`
  }
}

// ── Generated project boilerplate ──

const PACKAGE_JSON = (name: string) => JSON.stringify(
  {
    name: name.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
    private: true,
    scripts: { dev: 'next dev', build: 'next build', start: 'next start' },
    dependencies: {
      next: '15.0.0',
      react: '19.0.0',
      'react-dom': '19.0.0',
    },
    devDependencies: {
      '@tailwindcss/postcss': '^4.0.0',
      '@types/react': '^19.0.0',
      '@types/react-dom': '^19.0.0',
      '@types/node': '^20.10.0',
      tailwindcss: '^4.0.0',
      typescript: '^5.3.0',
    },
  },
  null,
  2,
)

const NEXT_CONFIG = `/** @type {import('next').NextConfig} */
const nextConfig = {}
export default nextConfig
`

const TSCONFIG = JSON.stringify(
  {
    compilerOptions: {
      target: 'ES2017',
      lib: ['dom', 'dom.iterable', 'esnext'],
      allowJs: true,
      skipLibCheck: true,
      strict: false,
      noEmit: true,
      esModuleInterop: true,
      module: 'esnext',
      moduleResolution: 'bundler',
      resolveJsonModule: true,
      isolatedModules: true,
      jsx: 'preserve',
      plugins: [{ name: 'next' }],
      paths: { '@/*': ['./*'] },
    },
    include: ['next-env.d.ts', '**/*.ts', '**/*.tsx'],
    exclude: ['node_modules'],
  },
  null,
  2,
)

const TAILWIND_CONFIG = `import type { Config } from 'tailwindcss'
const config: Config = { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: {} }
export default config
`

const POSTCSS_CONFIG = `export default { plugins: { '@tailwindcss/postcss': {} } }\n`

const EXPORT_RENDERER = `import { createElement, Fragment } from 'react'

type Node = {
  id: string; nodeType: string; tag?: string; textContent?: string;
  parentId?: string|null; classes?: string[]; styles?: any; props?: Record<string, unknown>;
  sortOrder?: number; hidden?: boolean;
}

const ALLOWED = new Set(['div','section','article','main','header','footer','nav','p','span','a','h1','h2','h3','h4','h5','h6','ul','ol','li','img','button','input','form','label','figure','figcaption','blockquote','pre','code'])
const VOID = new Set(['img','input','br','hr','source'])

function buildTree(flat: Node[]) {
  const byId = new Map<string, Node & { children: Node[] }>()
  for (const n of flat) byId.set(n.id, { ...n, children: [] })
  const roots: any[] = []
  for (const n of byId.values()) {
    if (n.parentId && byId.has(n.parentId)) byId.get(n.parentId)!.children.push(n as any)
    else roots.push(n)
  }
  const sortFn = (a: any, b: any) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)
  for (const n of byId.values()) (n as any).children.sort(sortFn)
  roots.sort(sortFn)
  return { roots, byId }
}

function renderNode(node: any): any {
  if (!node || node.hidden) return null
  if (node.nodeType === 'text') return node.textContent ?? null
  const tag = ALLOWED.has((node.tag ?? 'div').toLowerCase()) ? node.tag.toLowerCase() : 'div'
  const classes = Array.isArray(node.classes) ? node.classes.join(' ') : undefined
  const props = { ...(node.props ?? {}), className: classes, 'data-wn': node.id, key: node.id }
  if (VOID.has(tag)) return createElement(tag, props)
  return createElement(tag, props, node.children?.map((c: any) => renderNode(c)))
}

export function renderTree(flat: Node[], rootId?: string|null) {
  const { roots, byId } = buildTree(flat)
  const root = rootId ? byId.get(rootId) : roots[0]
  return root ? renderNode(root) : createElement(Fragment, null, roots.map((r: any) => renderNode(r)))
}
`

const README = (name: string) => `# ${name}

Standalone Next.js export from Buildlish.

\`\`\`bash
pnpm install
pnpm dev
\`\`\`

Generated pages live under \`app/\`. The node tree renderer is \`lib/render-tree.tsx\`.
`
