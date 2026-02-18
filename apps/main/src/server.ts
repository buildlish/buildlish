import http from 'http'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import compression from 'compression'
import { authRoutes, BaseModule } from '@tedred/module-base'
import { WebsiteModule } from '@tedred/module-website'
import { CrmModule } from '@tedred/module-crm'
import { SalesModule } from '@tedred/module-sales'
import { AccountingModule } from '@tedred/module-accounting'
import { InventoryModule } from '@tedred/module-inventory'
import { PurchaseModule } from '@tedred/module-purchase'
import { HrModule } from '@tedred/module-hr'
import { ManufacturingModule } from '@tedred/module-manufacturing'
import { ProjectModule } from '@tedred/module-project'
import { HelpdeskModule } from '@tedred/module-helpdesk'
import { DocumentsModule } from '@tedred/module-documents'
import { ExpensesModule } from '@tedred/module-expenses'
import { NotificationModule } from '@tedred/module-notification'
import { MailModule } from '@tedred/module-mail'
import { initializeWebModule } from '@tedred/module-web'
import { logger, config, websocketService } from '@tedred/core'

const app = express()
const port = parseInt(config.get('PORT') || '3000')

// Security middleware
app.use(helmet())
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    // Get allowed origins from environment variables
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
    const { AutoApiGenerator } = require('@tedred/core')
    const documentation = AutoApiGenerator.getApiDocumentation()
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
    // Initialize base module (sets up database, models, etc.)
    await BaseModule.initialize()

    // Generate automatic APIs from all models
    await BaseModule.generateApis(app)

    // Seed default data
    await BaseModule.seed()

    // Initialize website module (models, APIs, seed data)
    await WebsiteModule.initialize()
    await WebsiteModule.generateApis(app)
    await WebsiteModule.seed()

    // Initialize CRM module (models, APIs, seed data)
    await CrmModule.initialize()
    await CrmModule.generateApis(app)
    await CrmModule.seed()

    // Initialize Sales module (models, APIs, seed data)
    await SalesModule.initialize()
    await SalesModule.generateApis(app)
    await SalesModule.seed()

    // Initialize Accounting module (app shell)
    await AccountingModule.initialize()
    await AccountingModule.generateApis(app)
    await AccountingModule.seed()

    // Initialize Inventory module (app shell)
    await InventoryModule.initialize()
    await InventoryModule.generateApis(app)
    await InventoryModule.seed()

    // Initialize Purchase module (app shell)
    await PurchaseModule.initialize()
    await PurchaseModule.generateApis(app)
    await PurchaseModule.seed()

    // Initialize HR module (app shell)
    await HrModule.initialize()
    await HrModule.generateApis(app)
    await HrModule.seed()

    // Initialize Manufacturing module (app shell)
    await ManufacturingModule.initialize()
    await ManufacturingModule.generateApis(app)
    await ManufacturingModule.seed()

    // Initialize Project module (app shell)
    await ProjectModule.initialize()
    await ProjectModule.generateApis(app)
    await ProjectModule.seed()

    // Initialize Helpdesk module (app shell)
    await HelpdeskModule.initialize()
    await HelpdeskModule.generateApis(app)
    await HelpdeskModule.seed()

    // Initialize Documents module (app shell)
    await DocumentsModule.initialize()
    await DocumentsModule.generateApis(app)
    await DocumentsModule.seed()

    // Initialize Expenses module (app shell)
    await ExpensesModule.initialize()
    await ExpensesModule.generateApis(app)
    await ExpensesModule.seed()

    // Initialize Notification module
    await NotificationModule.initialize()
    await NotificationModule.generateApis(app)
    await NotificationModule.seed()

    // Initialize Mail module
    await MailModule.initialize()
    await MailModule.generateApis(app)
    await MailModule.seed()

    // Initialize web module (adds additional routes)
    await initializeWebModule(app)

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
      logger.info(`🚀 Server running at http://localhost:${port}`)
      logger.info(`📚 API endpoints available at http://localhost:${port}/api`)
      logger.info(`📋 Auto-generated API docs available at http://localhost:${port}/api/docs`)
      logger.info(`🔐 Authentication endpoints available at http://localhost:${port}/api/auth`)
      logger.info(`⚙️ Admin setup available at http://localhost:${port}/api/auth/setup-admin`)
      logger.info(`🔌 WebSocket server initialized`)
    })
  } catch (error) {
    logger.error('Failed to start server:', error)
    process.exit(1)
  }
}

startServer()