import 'dotenv/config';
import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import morgan from 'morgan';
import {
  Database,
  Cache,
  logger,
  ConfigService,
  EventBus,
  QueueService,
  StorageService,
  AuthService,
  AddonLoader
} from '@tedred/core';
import { initializeBaseModule } from '@tedred/module-base';
import { initializeWebModule } from '@tedred/module-web';

class TedredApplication {
  private app: Application;
  private port: number;

  constructor() {
    this.app = express();
    this.port = parseInt(process.env.PORT || '3000');
  }

  private async initializeCore(): Promise<void> {
    logger.info('Initializing core services...');

    // Initialize configuration
    await ConfigService.initialize();

    // Initialize database
    await Database.connect();
    logger.info('Database connected');

    // Initialize cache
    await Cache.initialize();
    logger.info('Cache initialized');

    // Initialize event bus
    EventBus.initialize();
    logger.info('Event bus initialized');

    // Initialize queue service
    await QueueService.initialize();
    logger.info('Queue service initialized');

    // Initialize storage service
    await StorageService.initialize();
    logger.info('Storage service initialized');

    // Initialize auth service
    AuthService.initialize();
    logger.info('Auth service initialized');
  }

  private async initializeModules(): Promise<void> {
    logger.info('Initializing modules...');

    // Initialize base module (creates tables for all models)
    await initializeBaseModule();
    logger.info('Base module initialized');

    // Initialize web module
    await initializeWebModule(this.app);
    logger.info('Web module initialized');

    // Load addons from dynamic path
    if (process.env.ADDONS_PATH) {
      const addonLoader = AddonLoader.getInstance();
      await addonLoader.loadAddons();

      // Register addon routes
      const addonRoutes = addonLoader.getAddonRoutes();
      for (const [name, route] of addonRoutes) {
        this.app.use(`/addon/${name}`, route);
        logger.debug(`Registered addon route: /addon/${name}`);
      }
    }
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: false, // Disable for development
      crossOriginEmbedderPolicy: false
    }));

    // CORS
    this.app.use(cors({
      origin: process.env.WEB_APP_URL || 'http://localhost:5173',
      credentials: true
    }));

    // Compression
    this.app.use(compression());

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Logging
    this.app.use(morgan('combined', {
      stream: {
        write: (message: string) => logger.info(message.trim())
      }
    }));
  }

  private setupRoutes(): void {
    // Health check
    this.app.get('/health', (req: Request, res: Response) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    // API info
    this.app.get('/api', (req: Request, res: Response) => {
      res.json({
        name: 'Tedred ERP API',
        version: '1.0.0',
        modules: ['core', 'base', 'web']
      });
    });

    // Module APIs will be automatically registered by modules
  }

  private setupErrorHandling(): void {
    // 404 handler
    this.app.use((req: Request, res: Response) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.method} ${req.url} not found`
      });
    });

    // Global error handler
    this.app.use((err: any, req: Request, res: Response, next: any) => {
      logger.error('Unhandled error:', err);

      const status = err.status || 500;
      const message = err.message || 'Internal Server Error';

      res.status(status).json({
        error: message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
      });
    });
  }

  public async start(): Promise<void> {
    try {
      // Initialize core services
      await this.initializeCore();

      // Setup Express middleware
      this.setupMiddleware();

      // Initialize modules
      await this.initializeModules();

      // Setup routes
      this.setupRoutes();

      // Setup error handling
      this.setupErrorHandling();

      // Start server
      this.app.listen(this.port, '0.0.0.0', () => {
        logger.info(`🚀 Tedred ERP is running on port ${this.port}`);
        logger.info(`📊 Health check: http://localhost:${this.port}/health`);
        logger.info(`🌐 API info: http://localhost:${this.port}/api`);
      });

      // Graceful shutdown
      process.on('SIGTERM', this.shutdown.bind(this));
      process.on('SIGINT', this.shutdown.bind(this));

    } catch (error) {
      logger.error('Failed to start application:', error);
      process.exit(1);
    }
  }

  private async shutdown(): Promise<void> {
    logger.info('Shutting down gracefully...');

    try {
      await QueueService.close();
      await Cache.close();
      await Database.disconnect();

      logger.info('Shutdown complete');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }
}

// Start application
const app = new TedredApplication();
app.start().catch((error) => {
  console.error('Failed to start Tedred ERP:', error);
  process.exit(1);
});