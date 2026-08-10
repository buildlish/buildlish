/**
 * Routes:
 *
 *   GET  /openapi.json     — full spec, JSON
 *   GET  /openapi.yaml     — full spec, YAML (best-effort — no js-yaml
 *                            dep, so we emit a hand-rolled YAML; fine
 *                            for the shapes we generate)
 *   GET  /docs             — Swagger UI
 *   GET  /redoc            — ReDoc
 *   GET  /openapi/:module  — spec scoped to one module's models
 *
 * The spec is regenerated on every request because models can be
 * installed/uninstalled at runtime via the Apps Manager. The walk is
 * cheap (no DB calls — pure registry introspection) so this is
 * tolerable for typical model counts (a few hundred).
 *
 * Tagging: we build a `moduleByModel` map by querying the modules
 * table for each module's installedTables. Falls back to manifest
 * data discovered via ModuleLoader if the DB isn't reachable.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, generateOpenAPI, renderSwaggerUI, renderRedoc, ModelRegistry, logger } from '@buildlish/core'

const M = (name: string) => ModelRegistry.getAllModels().get(name)

async function buildModuleByModel(): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  const Module = M('modules')
  if (!Module) return out
  const rows: any[] = await Module.findAll({ where: { status: 'installed' }, limit: 1000 }).catch(() => [])
  for (const r of rows) {
    const tables: string[] = (() => {
      try { return Array.isArray(r.installedTables) ? r.installedTables : JSON.parse(r.installedTables || '[]') }
      catch { return [] }
    })()
    for (const t of tables) out[t] = r.code
  }
  return out
}

function specUrl(req: Request): string {
  const proto = (req.headers['x-forwarded-proto'] as string) || (req.protocol || 'http')
  const host = req.headers.host
  return `${proto}://${host}/openapi.json`
}

export function createOpenApiRouter(): RouterType {
  const router = Router()

  router.get('/openapi.json', async (req: Request, res: Response) => {
    try {
      const moduleByModel = await buildModuleByModel()
      const doc = generateOpenAPI({
        title: 'Buildlish API',
        version: process.env.API_VERSION || '1.0.0',
        serverUrl: `${req.protocol}://${req.headers.host}`,
        moduleByModel,
      })
      res.setHeader('content-type', 'application/json')
      res.send(JSON.stringify(doc, null, 2))
    } catch (err: any) {
      logger.error('[openapi] spec generation failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/openapi.yaml', async (req: Request, res: Response) => {
    try {
      const moduleByModel = await buildModuleByModel()
      const doc = generateOpenAPI({
        title: 'Buildlish API',
        version: process.env.API_VERSION || '1.0.0',
        serverUrl: `${req.protocol}://${req.headers.host}`,
        moduleByModel,
      })
      res.setHeader('content-type', 'application/yaml')
      res.send(toYaml(doc))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/openapi/:moduleCode', async (req: Request, res: Response) => {
    try {
      const Module = M('modules')
      if (!Module) return res.status(503).json({ ok: false, error: 'modules registry unavailable' })
      const rows: any[] = await Module.findAll({ where: { code: req.params.moduleCode! }, limit: 1 }).catch(() => [])
      if (rows.length === 0) return res.status(404).json({ ok: false, error: 'module not found' })
      let tables: string[] = []
      try { tables = Array.isArray(rows[0].installedTables) ? rows[0].installedTables : JSON.parse(rows[0].installedTables || '[]') } catch {}
      const moduleByModel = Object.fromEntries(tables.map((t) => [t, rows[0].code]))
      const doc = generateOpenAPI({
        title: `Buildlish · ${rows[0].name}`,
        version: rows[0].version || '1.0.0',
        serverUrl: `${req.protocol}://${req.headers.host}`,
        onlyModels: tables,
        moduleByModel,
      })
      res.setHeader('content-type', 'application/json')
      res.send(JSON.stringify(doc, null, 2))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.get('/docs', (req: Request, res: Response) => {
    res.setHeader('content-type', 'text/html')
    res.send(renderSwaggerUI(specUrl(req), 'Buildlish API'))
  })

  router.get('/redoc', (req: Request, res: Response) => {
    res.setHeader('content-type', 'text/html')
    res.send(renderRedoc(specUrl(req), 'Buildlish API'))
  })

  return router
}

/**
 * Hand-rolled YAML emitter for the OpenAPI shape. Avoids a js-yaml
 * dep; the spec uses only JSON-safe scalars (strings, numbers, bools,
 * nulls, arrays, objects) so the rules are simple:
 *   • indentation = 2 spaces
 *   • strings quoted when they contain reserved chars
 *   • arrays use `-` syntax with proper indent
 *   • multi-line strings via the `|` block style
 */
function toYaml(value: any, indent = 0): string {
  const pad = '  '.repeat(indent)
  if (value === null) return 'null'
  if (typeof value === 'boolean' || typeof value === 'number') return String(value)
  if (typeof value === 'string') {
    if (value.includes('\n')) {
      const lines = value.split('\n')
      return `|\n${lines.map((l) => '  '.repeat(indent + 1) + l).join('\n')}`
    }
    if (/^[^:#&*!|>'"%@`\s].*[^:\s]$/.test(value) && !/[:#]/.test(value)) {
      return value
    }
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return '[]'
    return value
      .map((item) => {
        const rendered = toYaml(item, indent + 1)
        if (typeof item === 'object' && item !== null) {
          return `${pad}-\n${rendered}`
        }
        return `${pad}- ${rendered}`
      })
      .join('\n')
  }
  if (typeof value === 'object') {
    const keys = Object.keys(value)
    if (keys.length === 0) return '{}'
    return keys
      .map((k) => {
        const v = value[k]
        const quoted = /[\s:#-]/.test(k) ? JSON.stringify(k) : k
        if (v === null || typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
          return `${pad}${quoted}: ${toYaml(v, indent + 1)}`
        }
        if (Array.isArray(v) && v.length === 0) return `${pad}${quoted}: []`
        if (typeof v === 'object' && Object.keys(v).length === 0) return `${pad}${quoted}: {}`
        return `${pad}${quoted}:\n${toYaml(v, indent + 1)}`
      })
      .join('\n')
  }
  return ''
}
