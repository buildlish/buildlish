import { Application, Router, Request, Response } from 'express';
import { Logger, AddonLoader, TenantContext, ModelRegistry } from '@tedred/core';
import { AuthService } from '@tedred/module-base';
import path from 'path';

const logger = new Logger('WebModule');

/**
 * Resolves a model name (class name, table name, or singular) to a registered ModelClass.
 * Tries multiple naming conventions to find the right model in the registry.
 */
function resolveModel(models: Map<string, any>, model: string): any | undefined {
  const lower = model.toLowerCase()

  // 1. Exact match (e.g. "companies" → "companies")
  let ModelClass = models.get(lower)
  if (ModelClass) return ModelClass

  // 2. Proper pluralization (e.g. "company" → "companies", "branch" → "branches")
  const plural = pluralize(lower)
  ModelClass = models.get(plural)
  if (ModelClass) return ModelClass

  // 3. Simple append 's' (e.g. "user" → "users")
  ModelClass = models.get(lower + 's')
  if (ModelClass) return ModelClass

  // 4. Try match by class name (e.g. "Company" → Company.name === "Company")
  for (const [, value] of models) {
    if (value.name === model || value.name?.toLowerCase() === lower) {
      return value
    }
  }

  return undefined
}

/**
 * Simple English pluralization for model name resolution.
 */
function pluralize(name: string): string {
  if (name.endsWith('y') && !name.endsWith('ay') && !name.endsWith('ey') && !name.endsWith('oy') && !name.endsWith('uy')) {
    return name.slice(0, -1) + 'ies'
  }
  if (name.endsWith('s') || name.endsWith('x') || name.endsWith('z') || name.endsWith('ch') || name.endsWith('sh')) {
    return name + 'es'
  }
  return name + 's'
}

export async function initializeWebModule(app: Application): Promise<void> {
  logger.info('Initializing web module...');

  const router = Router();

  // Password reset endpoint (for admin setup)
  router.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const { userId, newPassword, adminKey } = req.body;

      // Validate admin key from environment
      const validAdminKey = process.env.ADMIN_SETUP_KEY || 'tedred-admin-setup-2024';
      if (!adminKey || adminKey !== validAdminKey) {
        return res.status(403).json({
          success: false,
          message: 'Invalid admin key'
        });
      }

      if (!userId || !newPassword) {
        return res.status(400).json({
          success: false,
          message: 'User ID and new password are required'
        });
      }

      if (newPassword.length < 8) {
        return res.status(400).json({
          success: false,
          message: 'Password must be at least 8 characters long'
        });
      }

      // Use AuthService to reset password
      await AuthService.resetPassword(userId, newPassword);

      res.json({
        success: true,
        message: 'Password reset successfully'
      });

    } catch (error: any) {
      logger.error('Password reset failed:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Password reset failed'
      });
    }
  });

  // Authentication routes
  router.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const { username, password, rememberMe } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          success: false,
          message: 'Username and password are required'
        });
      }

      // Get session metadata from request
      const metadata = {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        device: req.get('User-Agent')?.includes('Mobile') ? 'Mobile' : 'Desktop',
        browser: req.get('User-Agent')?.includes('Chrome') ? 'Chrome' : 'Unknown'
      };

      // Use production AuthService
      const authResult = await AuthService.login(
        { username, password, rememberMe },
        metadata
      );

      res.json({
        success: true,
        token: authResult.token,
        refreshToken: authResult.refreshToken,
        user: authResult.user,
        session: authResult.session
      });

    } catch (error: any) {
      logger.error('Login failed:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Authentication failed'
      });
    }
  });

  router.post('/api/auth/refresh', async (req: Request, res: Response) => {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: 'Refresh token is required'
        });
      }

      // Use production AuthService
      const result = await AuthService.refreshToken(refreshToken);

      res.json({
        success: true,
        token: result.token,
        refreshToken: result.refreshToken
      });

    } catch (error: any) {
      logger.error('Token refresh failed:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Invalid or expired refresh token'
      });
    }
  });

  router.post('/api/auth/logout', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        await AuthService.logout(token);
      }

      res.json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error: any) {
      logger.error('Logout failed:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Internal server error'
      });
    }
  });

  router.get('/api/auth/me', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({
          success: false,
          message: 'No token provided'
        });
      }

      const token = authHeader.substring(7);

      // Verify token using production AuthService
      const payload = await AuthService.verifyToken(token);

      // Get user profile using production AuthService
      const user = await AuthService.getProfile(payload.userId);

      res.json({
        success: true,
        user: user
      });

    } catch (error: any) {
      logger.error('Get user failed:', error);
      res.status(401).json({
        success: false,
        message: error.message || 'Invalid token'
      });
    }
  });

  // API routes
  router.get('/api/menus', async (req: Request, res: Response) => {
    try {
      // This will be replaced with actual menu fetching from database
      const { Menu } = await import('@tedred/module-base');
      const menus = await Menu.findAll({
        where: { is_active: true },
        orderBy: { sequence: 'asc' }
      });

      res.json({
        success: true,
        data: menus
      });
    } catch (error) {
      logger.error('Failed to fetch menus:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch menus'
      });
    }
  });

  // Get all views for a model (DB-only)
  router.get('/api/views/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const { View } = await import('@tedred/module-base');

      // Views are stored with PascalCase model names (e.g. "Company")
      // Normalize: "company" → "Company", "Company" → "Company"
      const normalizedModel = model.charAt(0).toUpperCase() + model.slice(1).toLowerCase()

      const views = await View.findAll({
        where: { model: normalizedModel, is_active: true },
        orderBy: { sequence: 'asc' }
      })

      // Return the definition from each view record
      const definitions = views.map((v: any) => v.definition)

      res.json({
        success: true,
        data: definitions
      });
    } catch (error) {
      logger.error('Failed to fetch views:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch views'
      });
    }
  });

  // Get specific view for a model (DB-only)
  router.get('/api/views/:model/:type', async (req: Request, res: Response) => {
    try {
      const { model, type } = req.params;
      const { View } = await import('@tedred/module-base');

      // Try exact view ID: "company.list", "Company.list", etc.
      const lower = model.toLowerCase()
      const viewId = `${lower}.${type}`
      let viewRecord: any = await View.findById(viewId)

      if (!viewRecord) {
        // Try with PascalCase model match via query
        const normalizedModel = model.charAt(0).toUpperCase() + model.slice(1).toLowerCase()
        viewRecord = await View.findOne({
          model: normalizedModel, type, is_active: true
        })
      }

      if (!viewRecord) {
        return res.status(404).json({
          success: false,
          error: `View ${viewId} not found`
        });
      }

      res.json({
        success: true,
        data: viewRecord.definition
      });
    } catch (error) {
      logger.error('Failed to fetch view:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch view'
      });
    }
  });

  // Model data API
  router.get('/api/data/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const { page = 1, limit = 20, sort, filter } = req.query;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        logger.error(`Model ${model} not found in registry. Available models:`, Array.from(models.keys()));
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`
        });
      }

      const data = await ModelClass.findAll({
        limit: Number(limit),
        offset: (Number(page) - 1) * Number(limit),
        orderBy: sort ? JSON.parse(sort as string) : undefined,
        where: filter ? JSON.parse(filter as string) : undefined
      });

      res.json({
        success: true,
        data
      });
    } catch (error) {
      logger.error('Failed to fetch data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch data'
      });
    }
  });

  router.post('/api/data/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const data = req.body;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        logger.error(`Model ${model} not found in registry. Available models:`, Array.from(models.keys()));
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`
        });
      }

      logger.info(`Creating ${model} with data:`, data);

      // Filter out any timestamp fields that might have been sent
      const cleanData = { ...data };
      delete cleanData.created_at;
      delete cleanData.updated_at;
      delete cleanData.createdAt;
      delete cleanData.updatedAt;
      delete cleanData.id;

      const result = await ModelClass.create(cleanData);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Failed to create data:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create data'
      });
    }
  });

  router.put('/api/data/:model/:id', async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;
      const data = req.body;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`
        });
      }

      const result = await ModelClass.update(id, data);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      logger.error('Failed to update data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update data'
      });
    }
  });

  router.delete('/api/data/:model/:id', async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`
        });
      }

      await ModelClass.delete(id);

      res.json({
        success: true,
        message: 'Record deleted successfully'
      });
    } catch (error) {
      logger.error('Failed to delete data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete data'
      });
    }
  });

  // Addon management endpoints
  router.get('/api/addons', async (req: Request, res: Response) => {
    try {
      const addonLoader = AddonLoader.getInstance();
      const addons = addonLoader.getAllAddons().map(addon => ({
        name: addon.manifest.name,
        version: addon.manifest.version,
        description: addon.manifest.description,
        author: addon.manifest.author,
        enabled: addon.enabled,
        models: Array.from(addon.models.keys()),
        views: Array.from(addon.views.keys()),
        routes: Array.from(addon.routes.keys())
      }));

      res.json({
        success: true,
        data: addons
      });
    } catch (error) {
      logger.error('Failed to fetch addons:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch addons'
      });
    }
  });

  router.post('/api/addons/:name/enable', async (req: Request, res: Response) => {
    try {
      const { name } = req.params;
      const addonLoader = AddonLoader.getInstance();
      await addonLoader.enableAddon(name);

      res.json({
        success: true,
        message: `Addon ${name} enabled successfully`
      });
    } catch (error) {
      logger.error('Failed to enable addon:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to enable addon'
      });
    }
  });

  router.post('/api/addons/:name/disable', async (req: Request, res: Response) => {
    try {
      const { name } = req.params;
      const addonLoader = AddonLoader.getInstance();
      await addonLoader.disableAddon(name);

      res.json({
        success: true,
        message: `Addon ${name} disabled successfully`
      });
    } catch (error) {
      logger.error('Failed to disable addon:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to disable addon'
      });
    }
  });

  router.post('/api/addons/reload', async (req: Request, res: Response) => {
    try {
      const addonLoader = AddonLoader.getInstance();
      await addonLoader.loadAddons();

      res.json({
        success: true,
        message: 'Addons reloaded successfully'
      });
    } catch (error) {
      logger.error('Failed to reload addons:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to reload addons'
      });
    }
  });

  // Module discovery endpoint
  router.get('/api/modules', async (req: Request, res: Response) => {
    try {
      const fs = await import('fs');
      const path = await import('path');

      const modules: any[] = [];
      // The server is running from /apps/main, so we need to go up to the project root
      const projectRoot = process.cwd().endsWith('/apps/main') ?
        path.resolve(process.cwd(), '../..') :
        process.cwd();
      const modulesPath = path.join(projectRoot, 'modules');
      const addonsPath = path.join(projectRoot, 'addons');

      logger.info(`Module discovery paths:`, {
        projectRoot,
        modulesPath,
        addonsPath,
        modulesExists: fs.existsSync(modulesPath),
        addonsExists: fs.existsSync(addonsPath)
      });

      // Helper function to discover modules from a directory
      const discoverModules = async (basePath: string, sourceType: 'core' | 'addon') => {
        if (!fs.existsSync(basePath)) return;

        const items = fs.readdirSync(basePath);

        for (const item of items) {
          const itemPath = path.join(basePath, item);
          const stat = fs.lstatSync(itemPath);

          if (stat.isDirectory()) {
            try {
              // Look for package.json to get module metadata
              const packageJsonPath = path.join(itemPath, 'package.json');
              const manifestPath = path.join(itemPath, 'manifest.json');

              let moduleInfo: any = {
                id: item,
                name: item.charAt(0).toUpperCase() + item.slice(1),
                version: '1.0.0',
                description: `${item.charAt(0).toUpperCase() + item.slice(1)} module`,
                status: 'installed',
                enabled: true,
                category: sourceType === 'core' ? 'System' : 'Business',
                author: 'Tedred ERP',
                dependencies: [],
                models: [],
                fields: {},
                views: [],
                size: '0 MB',
                lastUpdated: new Date().toISOString().split('T')[0]
              };

              // Read package.json if it exists
              if (fs.existsSync(packageJsonPath)) {
                const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
                moduleInfo.name = packageJson.name?.replace('@tedred/module-', '') || moduleInfo.name;
                moduleInfo.version = packageJson.version || moduleInfo.version;
                moduleInfo.description = packageJson.description || moduleInfo.description;
                moduleInfo.author = packageJson.author || moduleInfo.author;
                moduleInfo.dependencies = packageJson.dependencies ? Object.keys(packageJson.dependencies) : [];
              }

              // Read manifest.json if it exists
              if (fs.existsSync(manifestPath)) {
                const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
                moduleInfo = { ...moduleInfo, ...manifest };
              }

              // Look for models directory to discover models
              const modelsPath = path.join(itemPath, 'src/models');
              if (fs.existsSync(modelsPath)) {
                const modelFiles = fs.readdirSync(modelsPath).filter(file => file.endsWith('.ts') || file.endsWith('.js'));
                moduleInfo.models = modelFiles.map(file => file.replace(/\.(ts|js)$/, ''));
              }

              // Look for views directory to discover views
              const viewsPath = path.join(itemPath, 'views');
              if (fs.existsSync(viewsPath)) {
                const viewFiles = fs.readdirSync(viewsPath, { recursive: true }).filter((file: any) =>
                  (file.endsWith('.ts') || file.endsWith('.js')) && !file.includes('node_modules')
                );
                moduleInfo.views = viewFiles.map((file: any) => file.replace(/\.(ts|js)$/, ''));
              }

              // Calculate directory size (approximation)
              try {
                const sizeInBytes = await getDirectorySize(itemPath);
                moduleInfo.size = `${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB`;
              } catch {
                moduleInfo.size = '0 MB';
              }

              modules.push(moduleInfo);
            } catch (error) {
              logger.warn(`Failed to parse module ${item}:`, error);
            }
          }
        }
      };

      // Helper function to calculate directory size
      const getDirectorySize = async (dirPath: string): Promise<number> => {
        let totalSize = 0;

        try {
          const items = fs.readdirSync(dirPath);

          for (const item of items) {
            if (item === 'node_modules' || item === '.git') continue; // Skip heavy directories

            const itemPath = path.join(dirPath, item);
            const stat = fs.lstatSync(itemPath);

            if (stat.isDirectory()) {
              totalSize += await getDirectorySize(itemPath);
            } else {
              totalSize += stat.size;
            }
          }
        } catch {
          // Ignore errors
        }

        return totalSize;
      };

      // Discover modules from both directories
      await discoverModules(modulesPath, 'core');
      await discoverModules(addonsPath, 'addon');

      res.json({
        success: true,
        modules
      });
    } catch (error) {
      logger.error('Failed to discover modules:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to discover modules'
      });
    }
  });

  // Mount router
  app.use(router);

  logger.info('Web module initialized successfully');
}

// Export view components for frontend
// TODO: These components need to be created
// export * from './components/ListView';
// export * from './components/FormView';
// export * from './components/KanbanView';
// export * from './components/CalendarView';
// export * from './components/GanttView';
// export * from './components/PivotView';
// export * from './components/GraphView';
// export * from './components/MapView';
// export * from './components/TimelineView';
// export * from './components/DashboardView';
// export * from './components/common/Icon';
// export * from './components/common/ViewHeader';
// export * from './components/common/SearchBar';
// export * from './components/common/FilterPanel';
// export * from './components/common/ActionMenu';
// export * from './components/auth/LoginView';
// export * from './components/auth/DatabaseSetupView';