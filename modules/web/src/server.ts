import { initTracing } from '@buildlish/core'

// Initialize OpenTelemetry BEFORE any other side-effectful imports so the
// auto-instrumentations can patch HTTP / Express / DB clients. If
// OTEL_EXPORTER_OTLP_ENDPOINT is unset the SDK runs as a no-op.
initTracing({
  serviceName: process.env.OTEL_SERVICE_NAME || 'buildlish-gateway',
  attributes: {
    'deployment.environment': process.env.NODE_ENV || 'development',
  },
})

import http from 'http'
import net from 'net'
import path from 'path'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import compression from 'compression'
import { authRoutes, databaseRoutes, oauth2Routes, tenantRoutes, surfacesRoutes, versionsRoutes } from '@buildlish/module-base'
import { logger, config, websocketService, ModuleLoader, ModuleValidationEngine, requestContextMiddleware, httpMetricsMiddleware, getMetrics, BusinessMetrics, extractTraceContext, initWebRtcSignaling, mountSoapServer, createGrpcServer, mountJsonRpcServer, eventBus } from '@buildlish/core'

const app = express()
const preferredPort = parseInt(config.get('PORT') || '3000')

function findFreePort(startPort: number): Promise<number> {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.listen(startPort, () => {
      server.close(() => resolve(startPort))
    })
    server.on('error', () => {
      resolve(findFreePort(startPort + 1))
    })
  })
}

// Security middleware
const isProduction = process.env.NODE_ENV === 'production'
app.use(helmet({
  contentSecurityPolicy: isProduction ? {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],  // unsafe-inline needed for ShadCN/React
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
      fontSrc: ["'self'"],
      connectSrc: ["'self'", "ws:", "wss:"],     // WebSocket support
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  } : false,
  crossOriginEmbedderPolicy: isProduction,
  hsts: isProduction ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
}))
app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://localhost:5174,http://localhost:5175').split(',');
    if (allowedOrigins.indexOf(origin) !== -1) {
      return callback(null, true);
    } else {
      console.log(`CORS blocked origin: ${origin}. Allowed: ${allowedOrigins.join(', ')}`);
      return callback(null, false);
    }
  },
  credentials: true
}))

// Extract upstream W3C trace context before anything else so downstream
// spans (DB queries, model calls, sagas, proxied service calls) link
// as children of the original caller's trace.
app.use((req, _res, next) => {
  extractTraceContext(req.headers as any, () => next())
})

// Request context (correlation IDs for all logs)
app.use(requestContextMiddleware('gateway'))

// Metrics collection (Prometheus — prom-client registry): per-route HTTP
// histograms, default Node runtime metrics (GC, event-loop lag, heap), and
// Buildlish business telemetry (apps built, build latency, LLM tokens/cost).
BusinessMetrics.init()
app.use(httpMetricsMiddleware())
app.get('/metrics', async (_req, res) => {
  try {
    res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
    res.send(await getMetrics().getMetrics())
  } catch (err: any) {
    res.status(500).send(`# metrics error: ${err?.message}`)
  }
})

// Logging and compression
app.use(morgan('combined'))
app.use(compression({
  // Don't compress SSE streams — they need to flush immediately for live progress
  filter: (req, res) => {
    if (res.getHeader('Content-Type') === 'text/event-stream') return false
    return compression.filter(req, res)
  },
}))

// Body parsing
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Deep health check — verifies DB + Redis connectivity for K8s/orchestrators
app.get('/health', async (_req, res) => {
  const checks: Record<string, string> = {}
  let healthy = true

  // Database
  try {
    const { db } = require('@buildlish/core')
    const dbOk = await db.healthCheck()
    checks.database = dbOk ? 'ok' : 'degraded'
    if (!dbOk) healthy = false
  } catch {
    checks.database = 'error'
    healthy = false
  }

  // Redis (optional — app works without it)
  try {
    const { cache } = require('@buildlish/core')
    const client = cache.getClient()
    checks.redis = client?.status === 'ready' ? 'ok' : 'unavailable'
  } catch {
    checks.redis = 'unavailable'
  }

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    checks,
  })
})

// Authentication routes
app.use('/api/auth', authRoutes)

// Surface discovery + resolver — public, needed before login.
app.use('/api/surfaces', surfacesRoutes)

// OAuth2 Provider routes
app.use('/api/oauth2', oauth2Routes)

// Tenant management routes (database-per-tenant mode)
app.use('/api/v1/tenants', tenantRoutes)

// Default route
app.get('/api', (req, res) => {
  res.json({
    message: 'Buildlish API',
    version: '1.0.0',
    status: 'running'
  })
})

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  try {
    const { ApiRouter } = require('@buildlish/core')
    const documentation = ApiRouter.getApiDocumentation()
    res.json(documentation)
  } catch (error) {
    res.json({
      message: 'API documentation will be available after server initialization',
      status: 'pending'
    })
  }
})

// ── Readiness flag — false while modules are still loading ──
let serverReady = false

// Early setup-status that responds while modules are still loading
// This prevents ECONNREFUSED → 500 errors in the frontend during startup.
// If module load failed (typically Postgres outage) the gateway stays
// up in degraded mode and reports the underlying reason here.
app.get('/api/auth/setup-status', (_req, res, next) => {
  if (serverReady) return next() // delegate to the real handler once ready
  const reason = (app as any).locals?.degradedReason as string | undefined
  if (reason) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'GATEWAY_DEGRADED',
        message: 'Gateway started but module load failed — check the database is reachable',
        detail: reason,
      },
    })
  }
  res.status(503).json({
    success: false,
    error: { code: 'SERVER_STARTING', message: 'Server is still initializing' }
  })
})


async function startServer() {
  try {
    // Resolve project root (modules/web/src/server.ts → project root)
    const projectRoot = path.resolve(__dirname, '..', '..', '..')

    // ── Start HTTP server early so frontend gets 503 instead of ECONNREFUSED ──
    const server = http.createServer(app)
    const port = await findFreePort(preferredPort)
    if (port !== preferredPort) {
      logger.warn(`Port ${preferredPort} is in use, using port ${port} instead`)
    }
    await new Promise<void>((resolve) => server.listen(port, resolve))
    logger.info(`HTTP server listening on port ${port} (loading modules...)`)

    // Initialize WebSocket early
    const io = websocketService.initialize(server)

    // WebRTC signaling on /webrtc namespace — peer-to-peer media/data
    // (server only relays SDP offer/answer + ICE candidates).
    initWebRtcSignaling(io)

    // Auto-discover and load all modules.
    // Failures here (typically a Postgres outage during boot) used to
    // crash the whole process and make every request to the gateway
    // ECONNREFUSED. Instead, log the failure and keep the HTTP server
    // alive — a fallback 503 handler at the end of the file replies
    // to any unmounted route so the frontend can show a real error
    // instead of an unreachable proxy.
    const loader = ModuleLoader.getInstance({
      modulesPath: path.join(projectRoot, 'modules'),
    })
    let degradedReason: string | null = null
    try {
      await loader.loadAll(app)
    } catch (err: any) {
      degradedReason = err?.message || String(err)
      logger.error('Module load failed — gateway entering degraded mode', err)
    }
    ;(app as any).locals.degradedReason = degradedReason

    // SOAP 1.1 service per registered model. Mounted after modules so
    // every model is in the registry. GET /soap/{table}?wsdl returns the
    // auto-generated WSDL; POST /soap/{table} accepts a SOAP envelope.
    const { apiAuthenticate: soapAuth } = await import('@buildlish/core')
    app.use('/soap', soapAuth)
    mountSoapServer(app)

    // JSON-RPC 2.0 single-endpoint API with Odoo-style model.* methods
    // (search, read, create, write, unlink, execute, search_count,
    // fields_get) over every registered model. Supports batched
    // requests and notifications per spec.
    app.use('/api/jsonrpc', soapAuth)
    mountJsonRpcServer(app)

    // gRPC server — opt-in transport for cross-service federation.
    // Starts when GRPC_PORT is set OR in development so the Dev Panel's
    // gRPC tester has something to talk to. Set GRPC_ENABLED=false to
    // force it off in development. If the preferred port is busy (common
    // when a stale dev process is still holding it) we fall back to an
    // OS-assigned port — the dev proxy looks up the actual bound port
    // via getLocalGrpcEndpoint() so callers don't need to know it.
    const grpcEnabled = process.env.GRPC_ENABLED !== 'false'
      && (!!process.env.GRPC_PORT || process.env.NODE_ENV !== 'production')
    if (grpcEnabled) {
      const preferredPort = parseInt(process.env.GRPC_PORT || '50051', 10)
      try {
        const { port: boundPort } = await createGrpcServer({ port: preferredPort })
        logger.info(`🔌 gRPC server listening on port ${boundPort}`)
      } catch (err: any) {
        const msg = String(err?.message || err)
        if (/EADDRINUSE|address already in use/i.test(msg)) {
          try {
            const { port: boundPort } = await createGrpcServer({ port: 0 })
            logger.warn(`Preferred gRPC port ${preferredPort} was busy — bound on OS-assigned port ${boundPort} instead`)
          } catch (err2: any) {
            logger.warn(`gRPC server failed to start: ${err2?.message || err2} — gRPC dev tab will be unavailable`)
          }
        } else {
          logger.warn(`gRPC server failed to start: ${msg} — gRPC dev tab will be unavailable`)
        }
      }
    }

    // Mark server as ready — the early setup-status guard will now pass through
    serverReady = true

    // ── MCP Server — AI-accessible resources, tools, and prompts ──
    // Any MCP client (Claude Desktop, Cursor, VS Code Copilot) can connect to /mcp
    const { createMCPRouter, MCPServer: mcpServer, registerModuleAuthoringTools } = await import('@buildlish/core')
    mcpServer.build()
    // Layer the module-authoring verbs (scaffold/install/upgrade/etc.) on
    // top of the auto-generated CRUD. These are what make Buildlish
    // actually buildable from an MCP client — without them an agent can
    // only read+write records, not create new models or apps.
    registerModuleAuthoringTools()
    app.use(createMCPRouter())
    logger.info(`MCP server ready at /mcp (${mcpServer.listTools().length} tools, ${mcpServer.listResources().length} resources)`)

    // ── Composer — natural language → live Mosaic UI ──
    const { registerBuiltinComposerTools, listComposerTools, mountComposerRouter } = await import('@buildlish/core') as any
    registerBuiltinComposerTools()
    if (process.env.COMPOSER_BRIDGE_MCP === 'true') {
      const { bridgeMcpTools } = await import('@buildlish/core')
      const n = await bridgeMcpTools()
      logger.info(`Composer: bridged ${n} MCP tools`)
    }
    const { apiAuthenticate: composerAuth } = await import('@buildlish/core')
    app.use('/api/ai', composerAuth)
    mountComposerRouter(app)
    logger.info(`✨ Composer ready at /api/ai/compose (${listComposerTools().length} tools available to LLM)`)

    // ── Admin: Database Management Endpoints ──
    const { apiAuthenticate } = await import('@buildlish/core')
    app.use('/api/admin/database', apiAuthenticate, databaseRoutes)

    // ── Resource Versions (timeline / diff / rollback) ──
    // Mounted under /api/v1 (not /admin) so non-admins can read history
    // for resources they already have read access to. Rollback inside
    // versionsRoutes is gated separately by the route handler itself.
    app.use('/api/v1/versions', apiAuthenticate, versionsRoutes)

    // ── Admin: Module Reload / Upgrade Endpoints ──

    // Reload all modules (discover new + upgrade existing — applies DB changes & re-seeds)
    app.post('/api/admin/reload', apiAuthenticate, async (_req: any, res: any) => {
      try {
        const result = await loader.reloadModules(app)
        // Notify the views router (and any other listener) so caches
        // tied to the old module state get flushed immediately —
        // otherwise the freshly-seeded rows stay invisible to the API
        // until the view cache TTL expires.
        eventBus.emit('modules:reloaded', result)
        res.json({ success: true, data: result })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Upgrade a single module (re-read manifest, createAllTables, re-seed views/menus/data)
    app.post('/api/admin/modules/:code/upgrade', apiAuthenticate, async (req: any, res: any) => {
      try {
        const result = await loader.upgradeModule(req.params.code, app)
        eventBus.emit('module:upgraded', { code: req.params.code, result })
        res.json(result)
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Install a new module by code
    app.post('/api/admin/modules/:code/install', apiAuthenticate, async (req: any, res: any) => {
      try {
        const result = await loader.installModule(req.params.code, app)
        eventBus.emit('module:installed', { code: req.params.code, result })
        res.json(result)
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Uninstall a module by code (drops tables, removes seeded data)
    app.post('/api/admin/modules/:code/uninstall', apiAuthenticate, async (req: any, res: any) => {
      try {
        const result = await loader.uninstallModule(req.params.code)
        res.json(result)
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Validate a single module's definitions (views, menus, actions, data)
    app.get('/api/admin/modules/:code/validate', apiAuthenticate, async (req: any, res: any) => {
      try {
        const code = req.params.code
        const modulePath = path.resolve(projectRoot, 'modules', code)
        const manifestPath = path.join(modulePath, 'manifest.json')
        const fs = await import('fs')

        if (!fs.existsSync(manifestPath)) {
          return res.status(404).json({ success: false, error: `Module "${code}" not found` })
        }

        const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
        const report = await ModuleValidationEngine.validate(manifest, modulePath, {})
        res.json({ success: true, data: report })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Validate all modules
    app.get('/api/admin/modules/validate', apiAuthenticate, async (_req: any, res: any) => {
      try {
        const fs = await import('fs')
        const modulesDir = path.resolve(projectRoot, 'modules')
        const reports: any[] = []

        const dirs = fs.readdirSync(modulesDir).filter((d: string) => {
          return fs.existsSync(path.join(modulesDir, d, 'manifest.json'))
        })

        for (const dir of dirs) {
          const modulePath = path.join(modulesDir, dir)
          const manifest = JSON.parse(fs.readFileSync(path.join(modulePath, 'manifest.json'), 'utf8'))
          const report = await ModuleValidationEngine.validate(manifest, modulePath, {})
          reports.push(report)
        }

        const totalErrors = reports.reduce((sum, r) => sum + r.errors.length, 0)
        const totalWarnings = reports.reduce((sum, r) => sum + r.warnings.length, 0)
        res.json({
          success: true,
          data: {
            totalModules: reports.length,
            valid: reports.filter(r => r.valid).length,
            totalErrors,
            totalWarnings,
            reports,
          },
        })
      } catch (error: any) {
        res.status(500).json({ success: false, error: error.message })
      }
    })

    // Serve uploaded files from storage directory
    app.use('/storage', express.static(path.resolve(projectRoot, 'storage')))

    // In production, serve the built frontend
    if (isProduction) {
      const clientDir = path.resolve(__dirname, '..', 'dist', 'client')
      app.use(express.static(clientDir))

      // SPA fallback: serve index.html for non-API routes
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next()
        res.sendFile(path.join(clientDir, 'index.html'))
      })
    }

    // 404 handler (must be after all routes are added)
    app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Route not found'
        }
      })
    })

    // Error handler
    app.use((error: any, req: any, res: any, next: any) => {
      logger.error('Server error:', error)
      res.status(500).json({
        success: false,
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Internal server error'
        }
      })
    })

    // Server is already listening (started early above) — log ready state
    logger.info(`Server ready at http://localhost:${port}`)
    logger.info(`API endpoints available at http://localhost:${port}/api`)
    logger.info(`Authentication endpoints available at http://localhost:${port}/api/auth`)

    // ── Graceful Shutdown ──────────────────────────────────────────────
    let shuttingDown = false
    const SHUTDOWN_TIMEOUT_MS = parseInt(process.env.SHUTDOWN_TIMEOUT || '15000')

    const gracefulShutdown = async (signal: string) => {
      if (shuttingDown) return
      shuttingDown = true
      logger.info(`Received ${signal} — starting graceful shutdown...`)

      // 1. Stop accepting new connections
      server.close(() => {
        logger.info('HTTP server closed — no more connections')
      })

      // 2. Stop EventBus polling
      try {
        const { EventBus } = require('@buildlish/core')
        EventBus.stop()
        logger.info('EventBus stopped')
      } catch {}

      // 3. Close database pools
      try {
        const { DatabaseRouter } = require('@buildlish/core')
        await DatabaseRouter.closeAll()
        logger.info('Database pools closed')
      } catch {}

      // 3b. Close tenant pools (database-per-tenant mode)
      try {
        const { TenantPoolManager } = require('@buildlish/core')
        await TenantPoolManager.closeAll()
        logger.info('Tenant pools closed')
      } catch {}

      // 4. Close Redis cache
      try {
        const { cache } = require('@buildlish/core')
        if (cache?.quit) await cache.quit()
        logger.info('Redis connection closed')
      } catch {}

      logger.info('Graceful shutdown complete')
      process.exit(0)
    }

    // Force exit if shutdown takes too long
    const forceExit = (signal: string) => {
      gracefulShutdown(signal)
      setTimeout(() => {
        logger.error(`Shutdown timed out after ${SHUTDOWN_TIMEOUT_MS}ms — forcing exit`)
        process.exit(1)
      }, SHUTDOWN_TIMEOUT_MS).unref()
    }

    process.on('SIGINT', () => forceExit('SIGINT'))
    process.on('SIGTERM', () => forceExit('SIGTERM'))

  } catch (error) {
    logger.error('Failed to start server:', error)
    process.exit(1)
  }
}

startServer()
