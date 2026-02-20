import http from 'http'
import path from 'path'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import compression from 'compression'
import { authRoutes } from '@tedred/module-base'
import { logger, config, websocketService, ModuleLoader } from '@tedred/core'

const app = express()
const port = parseInt(config.get('PORT') || '3000')

// Security middleware
const isProduction = process.env.NODE_ENV === 'production'
app.use(helmet({
  contentSecurityPolicy: isProduction ? undefined : false,
  crossOriginEmbedderPolicy: isProduction,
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

// Logging and compression
app.use(morgan('combined'))
app.use(compression())

// Body parsing
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Authentication routes
app.use('/api/auth', authRoutes)

// Default route
app.get('/api', (req, res) => {
  res.json({
    message: 'Tedred ERP API',
    version: '1.0.0',
    status: 'running'
  })
})

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  try {
    const { ApiRouter } = require('@tedred/core')
    const documentation = ApiRouter.getApiDocumentation()
    res.json(documentation)
  } catch (error) {
    res.json({
      message: 'API documentation will be available after server initialization',
      status: 'pending'
    })
  }
})

async function startServer() {
  try {
    // Resolve project root (modules/web/src/server.ts → project root)
    const projectRoot = path.resolve(__dirname, '..', '..', '..')

    // Auto-discover and load all modules
    const loader = ModuleLoader.getInstance({
      modulesPath: path.join(projectRoot, 'modules'),
    })
    await loader.loadAll(app)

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

    // Create HTTP server and initialize WebSocket
    const server = http.createServer(app)
    websocketService.initialize(server)

    // Start server
    server.listen(port, () => {
      logger.info(`Server running at http://localhost:${port}`)
      logger.info(`API endpoints available at http://localhost:${port}/api`)
      logger.info(`Auto-generated API docs available at http://localhost:${port}/api/docs`)
      logger.info(`Authentication endpoints available at http://localhost:${port}/api/auth`)
      logger.info(`Admin setup available at http://localhost:${port}/api/auth/setup-admin`)
      logger.info(`WebSocket server initialized`)
    })
  } catch (error) {
    logger.error('Failed to start server:', error)
    process.exit(1)
  }
}

startServer()
