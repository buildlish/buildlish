import type { Request, Response, RouterType } from '@buildlish/core'

import { Artifact } from '../models/Artifact.model'
import { PreviewSession } from '../models/PreviewSession.model'
import { PreviewBundler } from '../services/preview/PreviewBundler'
import { TypeChecker } from '../services/preview/TypeChecker'
import { TestRunner } from '../services/preview/TestRunner'
import { Router } from "@buildlish/core";

/**
 * Preview engine HTTP surface.
 *
 *   GET  /preview/sessions/:sessionId/iframe.html
 *        Self-contained HTML page that loads the bundle, mounts
 *        React, and posts console + errors back to the parent
 *        window. The build mode UI mounts this in an iframe.
 *
 *   GET  /preview/sessions/:sessionId/bundle.js
 *        ESM bundle of the artifact + branch siblings. Cached
 *        per (artifactId, bodyHash) — re-requesting the same
 *        hash returns the cached bundle.
 *
 *   POST /preview/sessions
 *        Create a session for an artifact (or upsert on
 *        artifactId).
 *
 *   PATCH /preview/sessions/:id
 *        Update mode / props / heartbeat.
 *
 *   POST /preview/artifacts/:id/typecheck
 *        Run TypeChecker, return diagnostics.
 *
 *   POST /preview/artifacts/:id/test
 *        Run TestRunner, return pass/fail.
 *
 * The iframe.html intentionally doesn't take auth — preview
 * sessions are short-lived and the URL has a UUID. If you need
 * stronger isolation, put it behind a reverse-proxy auth check
 * (e.g. enforce same-origin via CSP).
 */
export function createPreviewRouter(): RouterType {
  const router = Router()
  const bundler = new PreviewBundler()

  // ── Sessions ──────────────────────────────────────────────────

  router.post('/preview/sessions', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const artifactId = String(body.artifactId || '')
      if (!artifactId) return res.status(400).json({ ok: false, error: 'artifactId required' })
      const artifact: any = await (Artifact as any).findById(artifactId).catch(() => null)
      if (!artifact) return res.status(404).json({ ok: false, error: 'Artifact not found' })

      const existing: any[] = await (PreviewSession as any).findAll({
        where: { artifactId, userId: resolveUserId(req) }, limit: 1,
      } as any).catch(() => [])
      let session: any
      if (Array.isArray(existing) && existing.length > 0) {
        session = existing[0]
        await (PreviewSession as any).update(session.id, {
          renderMode: body.renderMode || session.renderMode,
          props: body.props ?? session.props,
          lastSeenAt: new Date().toISOString(),
        })
      } else {
        session = await (PreviewSession as any).create({
          artifactId,
          branchId: artifact.branchId,
          entryPath: artifact.path,
          renderMode: body.renderMode || inferRenderMode(artifact),
          props: body.props || {},
          userId: resolveUserId(req),
          lastSeenAt: new Date().toISOString(),
        })
      }
      res.json({ ok: true, session })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/preview/sessions/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = { lastSeenAt: new Date().toISOString() }
      for (const k of ['renderMode', 'props']) if (k in body) patch[k] = body[k]
      await (PreviewSession as any).update(req.params.id, patch)
      const updated = await (PreviewSession as any).findById(req.params.id)
      res.json({ ok: true, session: updated })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  // ── Bundle + iframe ───────────────────────────────────────────

  router.get('/preview/sessions/:sessionId/bundle.js', async (req: Request, res: Response) => {
    try {
      const session: any = await (PreviewSession as any).findById(req.params.sessionId).catch(() => null)
      if (!session) return res.status(404).type('text').send('// session not found')
      const artifact: any = await (Artifact as any).findById(session.artifactId).catch(() => null)
      if (!artifact) return res.status(404).type('text').send('// artifact not found')

      const tenantId = resolveTenant(req)
      const result = await bundler.bundleArtifact(artifact.id, tenantId)

      if (result.errors.length > 0) {
        const errorBody =
          `// Bundle failed\n` +
          result.errors.map((e) => `// ${e.file ?? ''}:${e.line ?? '?'}: ${e.message}`).join('\n') +
          `\nwindow.parent?.postMessage(${JSON.stringify({ type: 'preview:bundle-error', errors: result.errors })}, '*');\n`
        return res.type('application/javascript').send(errorBody)
      }

      // Cache the hash on the session so re-runs short-circuit.
      try {
        await (PreviewSession as any).update(session.id, {
          lastBundleHash: result.hash,
          lastBundleSize: Buffer.byteLength(result.bundle, 'utf8'),
          lastBundleAt: new Date().toISOString(),
        })
      } catch { /* tolerate */ }

      res.type('application/javascript')
      res.set('Cache-Control', 'no-store')
      res.send(result.bundle)
    } catch (err: any) {
      res.status(500).type('text').send(`// preview bundle error: ${err?.message || err}`)
    }
  })

  router.get('/preview/sessions/:sessionId/iframe.html', async (req: Request, res: Response) => {
    try {
      const session: any = await (PreviewSession as any).findById(req.params.sessionId).catch(() => null)
      if (!session) return res.status(404).type('text/html').send('<h1>Session not found</h1>')
      const artifact: any = await (Artifact as any).findById(session.artifactId).catch(() => null)
      if (!artifact) return res.status(404).type('text/html').send('<h1>Artifact not found</h1>')

      const html = renderIframeHtml({
        sessionId: session.id,
        artifactPath: artifact.path,
        renderMode: session.renderMode || 'component',
        props: session.props || {},
      })
      res.type('text/html').send(html)
    } catch (err: any) {
      res.status(500).type('text/html').send(`<pre>${err?.message || err}</pre>`)
    }
  })

  // ── Diagnostics ───────────────────────────────────────────────

  router.post('/preview/artifacts/:id/typecheck', async (req: Request, res: Response) => {
    const result = await TypeChecker.check(req.params.id)
    res.json(result)
  })

  router.post('/preview/artifacts/:id/test', async (req: Request, res: Response) => {
    const tenantId = resolveTenant(req)
    const result = await TestRunner.runForArtifact(req.params.id, tenantId)
    res.json(result)
  })

  return router
}

// ── helpers ────────────────────────────────────────────────────────

function inferRenderMode(artifact: any): string {
  if (artifact.kind === 'tsx' || artifact.kind === 'jsx') return 'component'
  if (artifact.kind === 'json' && artifact.path.includes('views/')) return 'view'
  return 'raw'
}

function resolveTenant(req: Request): string {
  return String((req as any).user?.tenantId ?? (req.headers['x-tenant-id'] ?? 'dev'))
}

function resolveUserId(req: Request): string {
  return String((req as any).user?.id ?? 'dev')
}

/**
 * The iframe shell. Loads React + ReactDOM from a CDN ESM build
 * (the bundler marks them external), then imports the bundle
 * and mounts based on `renderMode`. Hard-codes a thin error
 * boundary + console patch so errors show up in the parent's
 * preview pane instead of disappearing into the iframe.
 *
 * No CSS framework here — keeps the harness tiny + lets the
 * artifact bring its own styling. The parent window controls
 * theme via postMessage if needed.
 */
function renderIframeHtml(opts: {
  sessionId: string
  artifactPath: string
  renderMode: string
  props: Record<string, any>
}): string {
  const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const propsJson = JSON.stringify(opts.props).replace(/</g, '\\u003c')
  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Yahya preview · ${escape(opts.artifactPath)}</title>
  <script type="importmap">
    {
      "imports": {
        "react": "https://esm.sh/react@18.3.1?bundle",
        "react-dom": "https://esm.sh/react-dom@18.3.1?bundle",
        "react-dom/client": "https://esm.sh/react-dom@18.3.1/client?bundle",
        "react/jsx-runtime": "https://esm.sh/react@18.3.1/jsx-runtime",
        "react/jsx-dev-runtime": "https://esm.sh/react@18.3.1/jsx-dev-runtime",
        "lucide-react": "https://esm.sh/lucide-react@0.574.0?external=react"
      }
    }
  </script>
  <style>
    html, body { margin: 0; padding: 0; font-family: -apple-system, system-ui, sans-serif; color: #0F172A; }
    #root { min-height: 100vh; }
    .yahya-preview-error { color: #B91C1C; padding: 16px; font-family: monospace; white-space: pre-wrap; }
  </style>
</head>
<body>
  <div id="root"></div>
  <script type="module">
    // ── Console + error capture ───────────────────────────────
    const send = (payload) => {
      try { window.parent?.postMessage({ source: 'yahya-preview', ...payload }, '*') } catch {}
    }
    for (const level of ['log','info','warn','error','debug']) {
      const orig = console[level].bind(console)
      console[level] = (...args) => {
        try { send({ type: 'console', level, args: args.map(stringify) }) } catch {}
        orig(...args)
      }
    }
    window.addEventListener('error', (e) => send({ type: 'error', message: e.message, stack: e.error?.stack, line: e.lineno, col: e.colno }))
    window.addEventListener('unhandledrejection', (e) => send({ type: 'unhandledrejection', reason: stringify(e.reason) }))
    function stringify(v) {
      if (v === undefined) return 'undefined'
      if (v === null) return 'null'
      if (typeof v === 'string') return v
      if (typeof v === 'function') return v.toString()
      try { return JSON.stringify(v, null, 2) } catch { return String(v) }
    }

    send({ type: 'ready' })

    // Heartbeat the session so the GC doesn't reap it.
    setInterval(() => {
      fetch('/api/yahya/preview/sessions/${opts.sessionId}', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {})
    }, 60_000)

    // ── Mount ─────────────────────────────────────────────────
    const mode = ${JSON.stringify(opts.renderMode)}
    const props = ${propsJson}

    try {
      const mod = await import('/api/yahya/preview/sessions/${opts.sessionId}/bundle.js')
      const React = (await import('react')).default
      const { createRoot } = await import('react-dom/client')
      const root = createRoot(document.getElementById('root'))

      const ErrorBoundary = class extends React.Component {
        constructor(p) { super(p); this.state = { err: null } }
        static getDerivedStateFromError(err) { return { err } }
        componentDidCatch(err, info) {
          send({ type: 'error', message: err.message, stack: err.stack, info: info?.componentStack })
        }
        render() {
          if (this.state.err) {
            return React.createElement('div', { className: 'yahya-preview-error' },
              'Render error: ' + this.state.err.message + '\\n' + (this.state.err.stack || ''))
          }
          return this.props.children
        }
      }

      if (mode === 'component') {
        const Comp = mod.default || mod[Object.keys(mod)[0]]
        if (typeof Comp !== 'function') {
          root.render(React.createElement('div', { className: 'yahya-preview-error' },
            'Expected a default export that is a React component, got ' + typeof Comp))
        } else {
          root.render(React.createElement(ErrorBoundary, null, React.createElement(Comp, props)))
        }
        send({ type: 'mounted' })
      } else if (mode === 'raw') {
        root.render(React.createElement('pre', null, 'Bundle loaded. Exports: ' + Object.keys(mod).join(', ')))
        send({ type: 'mounted' })
      } else {
        root.render(React.createElement('div', { className: 'yahya-preview-error' },
          'Render mode "' + mode + '" not yet supported in the iframe shell.'))
      }
    } catch (err) {
      send({ type: 'error', message: err?.message || String(err), stack: err?.stack })
      document.getElementById('root').innerHTML = '<div class="yahya-preview-error">Failed to load bundle: ' + (err?.message || err) + '</div>'
    }
  </script>
</body>
</html>`
}
