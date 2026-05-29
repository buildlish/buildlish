/**
 * CodeCompiler — turns WebCodeComponent source into runnable JS.
 *
 * Strategy:
 *   - Server-side: use @swc/core to transform TSX/TS/JSX → CommonJS-style JS
 *     and store as `compiledJs` on the row. Hash-keyed; recompilation only
 *     happens when sourceHash changes.
 *   - Client-side: the same compiled JS is shipped to the sandboxed iframe.
 *
 * @swc/core is loaded lazily and the service falls back to a passthrough when
 * absent so the rest of the module remains importable in environments without
 * the native compiler.
 */

import { createHash } from 'node:crypto'
import { logger } from '@buildlish/core'
import { WebCodeComponent } from '../models/WebCodeComponent.model'

type SwcModule = {
  transform: (source: string, options: Record<string, unknown>) => Promise<{ code: string; map?: string }>
}

let cachedSwc: SwcModule | null = null
let swcImportFailed = false

async function loadSwc(): Promise<SwcModule | null> {
  if (cachedSwc) return cachedSwc
  if (swcImportFailed) return null
  try {
    const mod = await import('@swc/core' as never).catch(() => null)
    if (!mod) {
      swcImportFailed = true
      return null
    }
    cachedSwc = mod as unknown as SwcModule
    return cachedSwc
  } catch {
    swcImportFailed = true
    return null
  }
}

function hashSource(src: string, language: string): string {
  return createHash('sha256').update(`${language}\n${src}`).digest('hex')
}

const SWC_OPTIONS = {
  jsc: {
    parser: { syntax: 'typescript', tsx: true, decorators: false },
    target: 'es2022',
    transform: { react: { runtime: 'automatic' } },
    keepClassNames: true,
  },
  module: { type: 'commonjs' },
  minify: false,
  sourceMaps: false,
}

export interface CompileResult {
  ok: boolean
  compiledJs?: string
  sourceHash?: string
  error?: string
}

export class CodeCompiler {
  /**
   * Compile a WebCodeComponent's sourceCode. If the source hasn't changed
   * since the last compile (same hash), returns the cached compiledJs.
   */
  static async compile(componentId: string): Promise<CompileResult> {
    const row: any = await WebCodeComponent.findById(componentId)
    if (!row) return { ok: false, error: 'Component not found' }

    const src = row.sourceCode ?? ''
    if (!src.trim()) return { ok: false, error: 'Empty source' }

    const hash = hashSource(src, row.language ?? 'tsx')
    if (row.sourceHash === hash && row.compiledJs && row.status === 'compiled') {
      return { ok: true, compiledJs: row.compiledJs, sourceHash: hash }
    }

    const swc = await loadSwc()
    if (!swc) {
      await WebCodeComponent.update(componentId, {
        status: 'broken',
        sourceHash: hash,
      })
      return {
        ok: false,
        error: '@swc/core is not installed. Run `pnpm add @swc/core` in modules/website to enable code component compilation.',
      }
    }

    try {
      const opts = { ...SWC_OPTIONS } as Record<string, unknown>
      const result = await swc.transform(src, opts)

      await WebCodeComponent.update(componentId, {
        compiledJs: result.code,
        sourceHash: hash,
        status: 'compiled',
      })

      return { ok: true, compiledJs: result.code, sourceHash: hash }
    } catch (err: any) {
      logger.error(`CodeCompiler.compile failed for ${componentId}`, err)
      await WebCodeComponent.update(componentId, {
        status: 'broken',
        sourceHash: hash,
      })
      return { ok: false, error: err?.message ?? String(err) }
    }
  }

  /**
   * Build the HTML string that runs a compiled code component inside an
   * isolated sandboxed iframe (no parent access). Used by the client-side
   * NodeRenderer when a code component has runtime='iframe' or 'client'.
   */
  static iframeHtml(componentName: string, compiledJs: string, props: Record<string, unknown> = {}): string {
    const propsJson = JSON.stringify(props).replace(/</g, '\\u003c')
    const codeJson = JSON.stringify(compiledJs).replace(/</g, '\\u003c')
    const nameJson = JSON.stringify(componentName).replace(/</g, '\\u003c')

    // Single-file React 19 + Babel-free runtime via esm.sh
    return `<!doctype html><html><head><meta charset="utf-8">
<style>html,body{margin:0;padding:0;font-family:system-ui,sans-serif;}*{box-sizing:border-box;}</style>
</head><body><div id="root"></div>
<script type="module">
import React from 'https://esm.sh/react@19'
import { createRoot } from 'https://esm.sh/react-dom@19/client'
const name = ${nameJson}
const props = ${propsJson}
const src = ${codeJson}
try {
  const exports = {}
  const module = { exports }
  const fn = new Function('exports','module','React','require', src + '\\nreturn module.exports;')
  const out = fn(exports, module, React, () => { throw new Error('require() not available in sandbox') })
  const Component = out.default || out[name] || (typeof out === 'function' ? out : null)
  if (!Component) throw new Error('No default export in code component')
  createRoot(document.getElementById('root')).render(React.createElement(Component, props))
} catch (e) {
  document.getElementById('root').innerHTML =
    '<pre style="padding:16px;color:#dc2626;background:#fef2f2;font-size:12px;white-space:pre-wrap;">'+
    String(e && e.message || e).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])+'</pre>'
}
</script></body></html>`
  }
}
