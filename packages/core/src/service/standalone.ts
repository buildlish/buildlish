import express from 'express'
import type { Express } from 'express'
import cors from 'cors'
import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { ApiRouter } from '../api/ApiRouter'
import { internalAuthMiddleware } from './internalAuth'
import { logger } from '../logger'
import { requestContextMiddleware } from '../api/middleware/requestContext'
import { initTracing, extractTraceContext } from '../observability'
import type { ServiceManifest } from './ServiceRegistry'
import fs from 'fs'
import path from 'path'

export interface StandaloneServiceOptions {
  /** Path to manifest.json or the manifest object directly */
  manifest: string | ServiceManifest
  /** Model classes to register */
  models: (typeof BaseModel)[]
  /** Port to listen on (overrides manifest) */
  port?: number
  /** Gateway URL for registration */
  gatewayUrl?: string
  /** Internal secret for auth */
  internalSecret?: string
  /** View definitions to seed */
  views?: any[]
  /** Menu definitions to seed */
  menus?: any[]
  /** Additional setup before starting */
  setup?: (app: Express) => void | Promise<void>
}

/**
 * Creates and starts a standalone microservice from TypeScript models.
 *
 * Usage:
 * ```ts
 * import { createStandaloneService } from '@buildlish/core'
 * import { Lead, CrmStage } from './models'
 *
 * createStandaloneService({
 *   manifest: './manifest.json',
 *   models: [Lead, CrmStage],
 *   port: 8003,
 * })
 * ```
 */
export async function createStandaloneService(options: StandaloneServiceOptions): Promise<Express> {
  // 1. Load manifest
  const manifest = loadManifest(options.manifest)
  const port = options.port || manifest.port || 8001
  const gatewayUrl = options.gatewayUrl || process.env.GATEWAY_URL || 'http://localhost:3000'
  const internalSecret = options.internalSecret || process.env.INTERNAL_SECRET

  logger.info(`Starting standalone service: ${manifest.code} (${manifest.language})`)

  // 1a. Initialize tracing so every request becomes a span linked to the
  //     caller's trace. Idempotent — safe if the parent has already inited.
  initTracing({
    serviceName: process.env.OTEL_SERVICE_NAME || manifest.code,
    attributes: {
      'service.version': manifest.version,
      'deployment.environment': process.env.NODE_ENV || 'development',
    },
  })

  // 2. Register models in local ModelRegistry
  //    @Model decorator auto-registers via BaseModel.register(this) in static block.
  //    We ensure ModelRegistry (separate map) is also populated for API routing.
  for (const ModelClass of options.models) {
    const tableName = ModelClass.getTableName()
    if (!ModelRegistry.get(tableName)) {
      ModelRegistry.register(tableName, ModelClass)
    }
    logger.info(`  Registered model: ${tableName}`)
  }

  // 3. Create Express app
  const app = express()
  app.use(cors())
  // Extract W3C trace context from inbound requests so spans created by
  // handlers / model calls / sagas link as children of the gateway's span.
  app.use((req, _res, next) => {
    extractTraceContext(req.headers as any, () => next())
  })
  app.use(requestContextMiddleware(manifest.code))
  app.use(express.json({ limit: '2mb' }))
  app.use(express.urlencoded({ extended: true, limit: '2mb' }))

  // 4. Health + manifest endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: manifest.code, timestamp: new Date().toISOString() })
  })

  app.get('/manifest', (_req, res) => {
    res.json(manifest)
  })

  // 5. Internal auth middleware for API routes
  app.use('/api', internalAuthMiddleware(internalSecret))

  // 6. Custom setup hook
  if (options.setup) {
    await options.setup(app)
  }

  // 7. Create tables
  await createTables(options.models)

  // 8. Mount API routes
  await ApiRouter.mount(app, {
    prefix: '/api/v1',
    enableAuth: false, // Internal auth already applied above
  })

  // 9. Start listening
  const server = app.listen(port, () => {
    logger.info(`Service "${manifest.code}" listening on port ${port}`)
  })

  // Merge views/menus from options into manifest for registration
  if (options.views && options.views.length > 0) {
    manifest.views = options.views
  }
  if (options.menus && options.menus.length > 0) {
    manifest.menus = options.menus
  }

  // Ensure models list is populated from registered model classes
  if (!manifest.models || manifest.models.length === 0) {
    manifest.models = options.models.map(m => m.getTableName())
  }

  // 10. Register with gateway (with auto-reconnect)
  let registrationTimer: ReturnType<typeof setInterval> | null = null
  const tryRegister = async () => {
    const ok = await registerWithGateway(manifest, port, gatewayUrl, internalSecret)
    if (ok && registrationTimer) {
      clearInterval(registrationTimer)
      registrationTimer = null
    }
    return ok
  }

  const registered = await tryRegister()
  if (!registered) {
    // Retry every 10 seconds until gateway is available
    logger.info(`Will retry gateway registration every 10s...`)
    registrationTimer = setInterval(() => tryRegister(), 10_000)
  }

  // Graceful shutdown with connection draining
  let shuttingDown = false
  const SHUTDOWN_TIMEOUT_MS = parseInt(process.env.SHUTDOWN_TIMEOUT || '10000')

  const shutdown = async (signal: string) => {
    if (shuttingDown) return
    shuttingDown = true
    logger.info(`Received ${signal} — shutting down service "${manifest.code}"...`)

    if (registrationTimer) clearInterval(registrationTimer)

    // 1. Deregister from gateway (best effort)
    try {
      await deregisterFromGateway(manifest.code, gatewayUrl, internalSecret)
    } catch {}

    // 2. Stop accepting new connections + drain existing
    server.close(() => {
      logger.info(`Service "${manifest.code}" connections drained`)
    })

    // 3. Close database pool
    try {
      const { DatabaseConnection } = await import('../database/index.js')
      await DatabaseConnection.getInstance()?.close()
    } catch {}

    logger.info(`Service "${manifest.code}" shutdown complete`)
    process.exit(0)
  }

  const forceExit = (signal: string) => {
    shutdown(signal)
    setTimeout(() => {
      logger.error(`Shutdown timed out after ${SHUTDOWN_TIMEOUT_MS}ms — forcing exit`)
      process.exit(1)
    }, SHUTDOWN_TIMEOUT_MS).unref()
  }

  process.on('SIGINT', () => forceExit('SIGINT'))
  process.on('SIGTERM', () => forceExit('SIGTERM'))

  return app
}

function loadManifest(input: string | ServiceManifest): ServiceManifest {
  if (typeof input !== 'string') return input

  const manifestPath = path.resolve(input)
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Manifest file not found: ${manifestPath}`)
  }

  const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))

  return {
    code: raw.code,
    name: raw.name || raw.code,
    version: raw.version || '1.0.0',
    language: raw.language || 'typescript',
    baseUrl: raw.baseUrl || `http://localhost:${raw.port || 8001}`,
    port: raw.port || 8001,
    models: raw.models || [],
    views: raw.views,
    menus: raw.menus,
    app: raw.app,
    dependencies: raw.dependencies || [],
  }
}

async function createTables(models: (typeof BaseModel)[]): Promise<void> {
  for (const ModelClass of models) {
    try {
      await ModelClass.createTable(ModelClass)
      logger.info(`  Table ready: ${ModelClass.getTableName()}`)
    } catch (err: any) {
      // Table likely already exists — that's fine with shared DB
      if (!err.message?.includes('already exists')) {
        logger.warn(`  Table creation issue for ${ModelClass.getTableName()}: ${err.message}`)
      }
    }
  }
}

async function registerWithGateway(
  manifest: ServiceManifest,
  port: number,
  gatewayUrl: string,
  internalSecret?: string,
): Promise<boolean> {
  const registrationManifest = {
    ...manifest,
    baseUrl: manifest.baseUrl || `http://localhost:${port}`,
  }

  try {
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    if (internalSecret) headers['x-internal-secret'] = internalSecret

    const res = await fetch(`${gatewayUrl}/internal/services/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify(registrationManifest),
    })

    if (res.ok) {
      logger.info(`Registered with gateway at ${gatewayUrl}`)
      return true
    } else {
      const body = await res.text()
      logger.warn(`Gateway registration returned ${res.status}: ${body}`)
      return false
    }
  } catch (err: any) {
    logger.warn(`Could not register with gateway (${gatewayUrl}): ${err.message}`)
    return false
  }
}

async function deregisterFromGateway(
  code: string,
  gatewayUrl: string,
  internalSecret?: string,
): Promise<void> {
  try {
    const headers: Record<string, string> = {}
    if (internalSecret) headers['x-internal-secret'] = internalSecret

    await fetch(`${gatewayUrl}/internal/services/${code}`, {
      method: 'DELETE',
      headers,
    })
  } catch {
    // Best effort
  }
}
