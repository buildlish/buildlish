import express from 'express'
import type { Express } from 'express'
import cors from 'cors'
import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { ApiRouter } from '../api/ApiRouter'
import { internalAuthMiddleware } from './internalAuth'
import { logger } from '../logger'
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
  /** Additional setup before starting */
  setup?: (app: Express) => void | Promise<void>
}

/**
 * Creates and starts a standalone microservice from TypeScript models.
 *
 * Usage:
 * ```ts
 * import { createStandaloneService } from '@tedred/core'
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

  // 2. Register models in local ModelRegistry
  for (const ModelClass of options.models) {
    ModelClass.register()
    logger.info(`  Registered model: ${ModelClass.getTableName()}`)
  }

  // 3. Create Express app
  const app = express()
  app.use(cors())
  app.use(express.json({ limit: '10mb' }))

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

  // 10. Register with gateway
  await registerWithGateway(manifest, port, gatewayUrl, internalSecret)

  // Graceful shutdown
  const shutdown = async () => {
    logger.info(`Shutting down service "${manifest.code}"...`)
    try {
      await deregisterFromGateway(manifest.code, gatewayUrl, internalSecret)
    } catch {}
    server.close()
    process.exit(0)
  }

  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)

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
      await ModelClass.createTable()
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
): Promise<void> {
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
    } else {
      const body = await res.text()
      logger.warn(`Gateway registration returned ${res.status}: ${body}`)
    }
  } catch (err: any) {
    logger.warn(`Could not register with gateway (${gatewayUrl}): ${err.message}. Will retry on next health check.`)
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
