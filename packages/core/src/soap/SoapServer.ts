import type { Express, Request, Response } from 'express'
import express from 'express'
import { ModelRegistry } from '../model/registry'
import { logger } from '../logger'
import { parseSoapEnvelope, buildSoapResponse, buildSoapFault } from './SoapEnvelope'
import { generateWsdl, soapPascalCase } from './WsdlGenerator'
import { ALL_OPERATIONS, type SoapOperation, type SoapServerOptions } from './types'

const DEFAULT_BASE_PATH = '/soap'
const DEFAULT_NS_PREFIX = 'https://buildlish.dev/soap/'

interface ModelEntry {
  tableName: string
  className: string
  ModelClass: any
  operations: SoapOperation[]
}

/** Maps the verb prefix in the SOAP operation name → BaseModel method group. */
const VERB_MAP: Record<string, SoapOperation> = {
  list: 'list',
  get: 'getById',
  getbyid: 'getById',
  create: 'create',
  update: 'update',
  delete: 'delete',
  count: 'count',
}

/**
 * Mount a SOAP 1.1 service for every registered model.
 *
 *   GET  /soap                   →  JSON list of available models
 *   GET  /soap/{table}?wsdl      →  auto-generated WSDL
 *   POST /soap/{table}           →  SOAP request (operation in Body)
 *
 * Operations per model: List{Name}, Get{Name}, Create{Name},
 * Update{Name}, Delete{Name}, Count{Name}. The verb prefix is matched
 * case-insensitively, so any of `List`, `ListCompany`, `ListCompanies`,
 * or `list` dispatches the same handler — clients don't need to know
 * the exact class-name suffix the WSDL declares.
 *
 * Authentication is intentionally NOT wired here — mount this behind
 * the same `apiAuthenticate` middleware used for the REST router.
 */
export function mountSoapServer(app: Express, options: SoapServerOptions = {}): void {
  const basePath = options.basePath || DEFAULT_BASE_PATH
  const nsPrefix = options.namespacePrefix || DEFAULT_NS_PREFIX
  const disabled = new Set<SoapOperation>(options.disabledOperations || [])
  const allowedOps = ALL_OPERATIONS.filter((op) => !disabled.has(op))

  const router = express.Router()
  // Accept any XML content type — clients vary in casing/charset
  router.use(express.text({
    type: (req) => {
      const ct = (req.headers['content-type'] || '').toString().toLowerCase()
      return ct.includes('xml')
    },
    limit: '10mb',
  }))

  // ── GET /soap → service catalog ──
  router.get('/', (req: Request, res: Response) => {
    const publicUrl = options.publicUrl || `${req.protocol}://${req.get('host')}`
    const models = listAvailableModels(options)
    res.json({
      success: true,
      basePath,
      modelCount: models.length,
      models: models.map((m) => ({
        tableName: m.tableName,
        className: m.className,
        wsdlUrl: `${publicUrl}${basePath}/${m.tableName}?wsdl`,
        endpoint: `${publicUrl}${basePath}/${m.tableName}`,
        operations: allowedOps.map((op) => mapOpToWsdlName(op, m.className)),
      })),
    })
  })

  router.get('/:table', (req: Request, res: Response) => {
    if (!('wsdl' in req.query)) {
      res.status(400).send('Use ?wsdl for service description, or POST a SOAP envelope.')
      return
    }
    const entry = resolveModel(req.params.table, options, allowedOps)
    if (!entry) {
      res.status(404).json({
        success: false,
        error: `Unknown model: ${req.params.table}`,
        availableModels: listAvailableModels(options).map((m) => m.tableName),
      })
      return
    }

    const publicUrl = options.publicUrl || `${req.protocol}://${req.get('host')}`
    const serviceUrl = `${publicUrl}${basePath}/${entry.tableName}`
    const namespace = `${nsPrefix}${entry.tableName}`

    const wsdl = generateWsdl({
      tableName: entry.tableName,
      className: entry.className,
      schema: entry.ModelClass.schema || {},
      serviceUrl,
      namespace,
      operations: entry.operations,
    })
    res.type('text/xml').send(wsdl)
  })

  router.post('/:table', async (req: Request, res: Response) => {
    const entry = resolveModel(req.params.table, options, allowedOps)
    if (!entry) {
      const available = listAvailableModels(options).map((m) => m.tableName)
      res.type('text/xml').status(404).send(buildSoapFault({
        faultcode: 'Client',
        faultstring: `Unknown model: ${req.params.table}`,
        detail: { availableModels: available.slice(0, 50), total: available.length },
      }))
      return
    }

    const xml = typeof req.body === 'string' ? req.body : ''
    if (!xml) {
      res.type('text/xml').status(400).send(buildSoapFault({
        faultcode: 'Client',
        faultstring: 'Empty SOAP body — POST with Content-Type: text/xml and a SOAP envelope',
      }))
      return
    }

    let parsed
    try {
      parsed = parseSoapEnvelope(xml)
    } catch (err: any) {
      res.type('text/xml').status(400).send(buildSoapFault({
        faultcode: 'Client',
        faultstring: `Invalid SOAP envelope: ${err.message || err}`,
      }))
      return
    }

    try {
      const result = await dispatch(entry, parsed.operation, parsed.body)
      res.type('text/xml').send(buildSoapResponse(`${parsed.operation}Response`, result))
    } catch (err: any) {
      logger.error(`[soap] ${entry.tableName}.${parsed.operation} failed`, err)
      res.type('text/xml').status(500).send(buildSoapFault({
        faultcode: 'Server',
        faultstring: err?.message || String(err),
      }))
    }
  })

  app.use(basePath, router)
  logger.info(`📨 SOAP server mounted at ${basePath} (${ModelRegistry.getAllModels().size} models)`)
}

function listAvailableModels(options: SoapServerOptions): ModelEntry[] {
  const allowedOps = ALL_OPERATIONS.filter((op) => !(options.disabledOperations || []).includes(op))
  const out: ModelEntry[] = []
  for (const [tableName, ModelClass] of ModelRegistry.getAllModels()) {
    if (options.models && !options.models.includes(tableName)) continue
    out.push({
      tableName,
      className: deriveClassName(ModelClass, tableName),
      ModelClass,
      operations: allowedOps,
    })
  }
  return out.sort((a, b) => a.tableName.localeCompare(b.tableName))
}

function deriveClassName(ModelClass: any, tableName: string): string {
  return ModelClass.name && /^[A-Za-z]/.test(ModelClass.name)
    ? ModelClass.name
    : soapPascalCase(tableName)
}

function resolveModel(
  table: string | undefined,
  options: SoapServerOptions,
  allowedOps: SoapOperation[],
): ModelEntry | null {
  if (!table) return null
  if (options.models && !options.models.includes(table)) return null

  // Direct table-name lookup first (the canonical path).
  let ModelClass = ModelRegistry.get(table)

  // Fallback: case-insensitive table-name OR class-name match. Useful
  // when callers don't know the exact registered casing.
  if (!ModelClass) {
    const needle = table.toLowerCase()
    for (const [tableName, M] of ModelRegistry.getAllModels()) {
      if (tableName.toLowerCase() === needle || (M.name && M.name.toLowerCase() === needle)) {
        ModelClass = M
        table = tableName
        break
      }
    }
  }

  if (!ModelClass) return null
  return {
    tableName: table,
    className: deriveClassName(ModelClass, table),
    ModelClass,
    operations: allowedOps,
  }
}

async function dispatch(entry: ModelEntry, operation: string, body: any): Promise<any> {
  const { ModelClass, className, operations } = entry

  // Forgiving operation parser: peel the verb off the front and ignore
  // whatever suffix the client used (`ListCompany`, `ListCompanies`,
  // `List`, `list` all resolve to the same handler).
  const lowered = operation.toLowerCase()
  let verb: SoapOperation | null = null
  for (const prefix of Object.keys(VERB_MAP).sort((a, b) => b.length - a.length)) {
    if (lowered.startsWith(prefix)) {
      verb = VERB_MAP[prefix]!
      break
    }
  }
  if (!verb) {
    throw new Error(
      `Unknown operation: ${operation}. Expected one of: ${operations.map((o) => mapOpToWsdlName(o, className)).join(', ')}`,
    )
  }
  if (!operations.includes(verb)) {
    throw new Error(`Operation disabled: ${verb}`)
  }

  switch (verb) {
    case 'list': {
      const limit = parseIntOrUndefined(body?.limit)
      const offset = parseIntOrUndefined(body?.offset)
      const records = await ModelClass.findAll({ limit, offset })
      return { records }
    }
    case 'getById': {
      if (!body?.id) throw new Error('Missing id')
      const record = await ModelClass.findById(body.id)
      return { record }
    }
    case 'create': {
      const data = body?.record || {}
      const record = await ModelClass.create(data)
      return { record }
    }
    case 'update': {
      if (!body?.id) throw new Error('Missing id')
      const data = body?.record || {}
      const record = await ModelClass.update(body.id, data)
      return { record }
    }
    case 'delete': {
      if (!body?.id) throw new Error('Missing id')
      await ModelClass.delete(body.id)
      return { deleted: true }
    }
    case 'count': {
      const count = await ModelClass.count()
      return { count }
    }
  }
}

function mapOpToWsdlName(op: SoapOperation, className: string): string {
  switch (op) {
    case 'list': return `List${className}`
    case 'getById': return `Get${className}`
    case 'create': return `Create${className}`
    case 'update': return `Update${className}`
    case 'delete': return `Delete${className}`
    case 'count': return `Count${className}`
  }
}

function parseIntOrUndefined(v: any): number | undefined {
  if (v === undefined || v === null || v === '') return undefined
  const n = parseInt(String(v), 10)
  return Number.isFinite(n) ? n : undefined
}
