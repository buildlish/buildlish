import { Application, Router, Request, Response } from 'express';
import { Logger, AddonLoader, TenantContext, ModelRegistry, db, enrichViewDefinition, executeGraphQL, getSchemaSDL, ServiceRegistry, gatewayProxy } from '@tedred/core';
import type { ServiceManifest } from '@tedred/core';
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

  // 4. PascalCase → snake_case (e.g. "WebPage" → "web_pages", "WebTheme" → "web_themes")
  const snake = model.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()
  ModelClass = models.get(snake)
  if (ModelClass) return ModelClass
  ModelClass = models.get(pluralize(snake))
  if (ModelClass) return ModelClass
  ModelClass = models.get(snake + 's')
  if (ModelClass) return ModelClass

  // 5. Try match by class name (e.g. "Company" → Company.name === "Company")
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

  // ── Locale middleware — wraps every request in TenantContext with locale ──
  router.use((req: Request, _res: Response, next: any) => {
    // 1. Explicit header override
    let locale = (req.headers['x-locale'] as string) || ''
    // 2. Normalize dashes → underscores (e.g. en-US → en_US)
    locale = locale.replace('-', '_')
    // 3. Fallback to default
    if (!locale) locale = 'en_US'

    const tenantId = process.env.DEFAULT_TENANT_ID || '00000000-0000-0000-0000-000000000000'
    TenantContext.run({ tenantId, locale }, () => {
      next()
    })
  })

  // ── Internal service registration endpoints (microservices) ──
  const internalSecret = process.env.INTERNAL_SECRET || ''

  function verifyInternalSecret(req: Request, res: Response): boolean {
    if (!internalSecret) return true // No secret configured — allow
    const reqSecret = req.headers['x-internal-secret'] as string
    if (reqSecret !== internalSecret) {
      res.status(403).json({ success: false, error: 'Invalid internal secret' })
      return false
    }
    return true
  }

  // POST /internal/services/register — remote service announces itself
  app.post('/internal/services/register', async (req: Request, res: Response) => {
    try {
      if (!verifyInternalSecret(req, res)) return

      const manifest = req.body as ServiceManifest
      if (!manifest.code || !manifest.baseUrl || !manifest.models) {
        return res.status(400).json({ success: false, error: 'Missing required fields: code, baseUrl, models' })
      }

      // Register in ServiceRegistry
      ServiceRegistry.register(manifest)

      // Seed app, menus, views from manifest into DB
      await seedRemoteServiceData(manifest)

      // Run initial health check
      await ServiceRegistry.checkHealth(manifest.code)

      logger.info(`Remote service registered: ${manifest.code} → ${manifest.baseUrl}`)
      res.json({ success: true, message: `Service "${manifest.code}" registered` })
    } catch (error: any) {
      logger.error('Service registration failed:', error)
      res.status(500).json({ success: false, error: error.message || 'Registration failed' })
    }
  })

  // DELETE /internal/services/:code — deregister a service
  app.delete('/internal/services/:code', async (req: Request, res: Response) => {
    try {
      if (!verifyInternalSecret(req, res)) return

      const { code } = req.params
      const removed = ServiceRegistry.unregister(code)

      if (!removed) {
        return res.status(404).json({ success: false, error: `Service "${code}" not found` })
      }

      logger.info(`Remote service deregistered: ${code}`)
      res.json({ success: true, message: `Service "${code}" deregistered` })
    } catch (error: any) {
      logger.error('Service deregistration failed:', error)
      res.status(500).json({ success: false, error: error.message })
    }
  })

  // GET /internal/services — list registered services + health
  app.get('/internal/services', async (_req: Request, res: Response) => {
    res.json({ success: true, data: ServiceRegistry.getSummary() })
  })

  // Start periodic health checks for remote services
  ServiceRegistry.startHealthChecks()

  // ── Gateway proxy — intercepts /api/v1/:model for remote service models ──
  app.use(gatewayProxy(internalSecret))

  /**
   * Seeds app, menus, and views from a remote service manifest into the DB.
   * Uses the same pattern as ModuleLoader.seedFromManifest().
   */
  async function seedRemoteServiceData(manifest: ServiceManifest): Promise<void> {
    // Seed app
    if (manifest.app) {
      try {
        const AppModel = ModelRegistry.getAllModels().get('apps')
        if (AppModel) {
          const appData = {
            name: manifest.app.name || manifest.name,
            code: manifest.code,
            icon: manifest.app.icon,
            color: manifest.app.color,
            module: manifest.code,
            sequence: manifest.app.sequence,
            status: 'active',
            category: manifest.app.category,
            description: manifest.app.description,
          }
          const existing: any[] = await AppModel.findAll({ where: { code: appData.code }, limit: 1 })
          if (existing.length === 0) {
            await AppModel.create(appData)
          } else {
            await AppModel.update(existing[0].id, appData)
          }
        }
      } catch (e: any) {
        logger.warn(`Failed to seed app for service ${manifest.code}: ${e.message}`)
      }
    }

    // Seed menus
    if (manifest.menus && manifest.menus.length > 0) {
      try {
        const MenuModel = ModelRegistry.getAllModels().get('menus')
        const AppModel = ModelRegistry.getAllModels().get('apps')
        if (MenuModel) {
          let appId: string | null = null
          if (AppModel) {
            const apps: any[] = await AppModel.findAll({ where: { code: manifest.code }, limit: 1 })
            appId = apps[0]?.id || null
          }

          for (const menuDef of manifest.menus as any[]) {
            const isGroup = !!(menuDef.children && menuDef.children.length > 0)

            const upsertMenu = async (data: any): Promise<any> => {
              const existing: any[] = await MenuModel.findAll({ where: { code: data.code }, limit: 1 })
              if (existing.length === 0) return await MenuModel.create(data)
              const record = existing[0] as any
              await MenuModel.update(record.id, data)
              return { ...record, ...data, id: record.id }
            }

            if (isGroup) {
              const group = await upsertMenu({
                name: menuDef.name, code: menuDef.code, sequence: menuDef.sequence,
                level: 0, type: 'group', icon: menuDef.icon, is_active: true, app_id: appId,
                metadata: menuDef.metadata || { defaultOpen: false },
              })
              if (group) {
                for (const child of menuDef.children) {
                  await upsertMenu({
                    name: child.name, code: child.code, model: child.model,
                    view_id: child.view_id, view_type: child.view_type, icon: child.icon,
                    sequence: child.sequence, parent_id: group.id, app_id: appId,
                    level: 1, type: 'menu', action_type: 'view', is_active: true,
                  })
                }
              }
            } else {
              await upsertMenu({
                name: menuDef.name, code: menuDef.code, model: menuDef.model,
                view_id: menuDef.view_id, view_type: menuDef.view_type, icon: menuDef.icon,
                sequence: menuDef.sequence, level: 0, type: 'menu',
                action_type: menuDef.model ? 'view' : undefined, is_active: true, app_id: appId,
              })
            }
          }
        }
      } catch (e: any) {
        logger.warn(`Failed to seed menus for service ${manifest.code}: ${e.message}`)
      }
    }

    // Seed views
    if (manifest.views && manifest.views.length > 0) {
      try {
        const ViewModel = ModelRegistry.getAllModels().get('views')
        if (ViewModel) {
          for (const viewData of manifest.views) {
            const existing: any[] = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
            if (existing.length > 0) {
              await ViewModel.update(viewData.id, viewData)
            } else {
              await ViewModel.create(viewData)
            }
          }
        }
      } catch (e: any) {
        logger.warn(`Failed to seed views for service ${manifest.code}: ${e.message}`)
      }
    }
  }

  // Password reset endpoint (for admin setup)
  router.post('/api/auth/reset-password', async (req: Request, res: Response) => {
    try {
      const { userId, newPassword, adminKey } = req.body;

      // Validate admin key from environment (ADMIN_SETUP_KEY must be set)
      const validAdminKey = process.env.ADMIN_SETUP_KEY;
      if (!validAdminKey) {
        logger.error('ADMIN_SETUP_KEY environment variable is not set. Password reset is disabled.');
        return res.status(503).json({
          success: false,
          message: 'Password reset is not configured. Set ADMIN_SETUP_KEY environment variable.'
        });
      }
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

  // PUT /api/auth/profile — update own profile
  router.put('/api/auth/profile', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, message: 'No token provided' });
      }

      const token = authHeader.substring(7);
      const payload = await AuthService.verifyToken(token);

      const UserModel = ModelRegistry.getAllModels().get('users');
      if (!UserModel) {
        return res.status(500).json({ success: false, message: 'User model not found' });
      }

      // Whitelist editable fields (matches user.modal view definition)
      const allowed = ['firstName', 'lastName', 'displayName', 'email', 'phone', 'jobTitle', 'languageId', 'timezoneId'];
      const updates: Record<string, any> = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) {
          updates[key] = req.body[key];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ success: false, message: 'No valid fields to update' });
      }

      await UserModel.update(payload.userId, updates);
      const profile = await AuthService.getProfile(payload.userId);

      res.json({ success: true, data: profile });
    } catch (error: any) {
      logger.error('Update profile failed:', error);
      res.status(400).json({ success: false, error: { message: error.message || 'Update failed' } });
    }
  });

  // Helper: get model class from registry by table name
  function getModelFromRegistry(tableName: string): any {
    const models = ModelRegistry.getAllModels()
    return models.get(tableName)
  }

  // API routes
  router.get('/api/menus', async (req: Request, res: Response) => {
    try {
      const MenuModel = getModelFromRegistry('menus')
      if (!MenuModel) {
        return res.status(500).json({ success: false, error: 'Menu model not registered' })
      }
      const menus = await MenuModel.findAll({
        where: { is_active: true },
        orderBy: { sequence: 'asc' },
        limit: 500
      })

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
      const ViewModel = getModelFromRegistry('views')
      if (!ViewModel) {
        return res.status(500).json({ success: false, error: 'View model not registered' })
      }

      // Try exact model name first (e.g. "CrmLead"), then case-insensitive fallback
      let views: any[] = await ViewModel.findAll({
        where: { model, is_active: true },
        orderBy: { sequence: 'asc' }
      })

      if (views.length === 0) {
        // Fallback: search all active views and match case-insensitively
        const allViews: any[] = await ViewModel.findAll({
          where: { is_active: true },
          orderBy: { sequence: 'asc' }
        })
        const lower = model.toLowerCase()
        views = allViews.filter((v: any) => v.model?.toLowerCase() === lower)
      }

      const definitions = views.map((v: any) => enrichViewDefinition(v.definition))

      res.json({
        success: true,
        data: definitions
      });
    } catch (error: any) {
      logger.error('Failed to fetch views:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch views',
        detail: error?.message || String(error)
      });
    }
  });

  // Get specific view for a model (DB-only)
  router.get('/api/views/:model/:type', async (req: Request, res: Response) => {
    try {
      const { model, type } = req.params;
      const ViewModel = getModelFromRegistry('views')
      if (!ViewModel) {
        return res.status(500).json({ success: false, error: 'View model not registered' })
      }

      // Try exact view ID first: "company.list"
      const lower = model.toLowerCase()
      const viewId = `${lower}.${type}`

      let results: any[] = await ViewModel.findAll({
        where: { id: viewId },
        limit: 1
      })

      if (results.length === 0) {
        // Try exact model name match (preserves casing like "WebTheme")
        results = await ViewModel.findAll({
          where: { model, type, is_active: true },
          limit: 1
        })
      }

      if (results.length === 0) {
        // Try case-insensitive model match via all views for this type
        const allViews: any[] = await ViewModel.findAll({
          where: { type, is_active: true }
        })
        const match = allViews.find((v: any) =>
          v.model?.toLowerCase() === lower
        )
        if (match) results = [match]
      }

      if (results.length === 0) {
        return res.status(404).json({
          success: false,
          error: `View ${viewId} not found`
        });
      }

      res.json({
        success: true,
        data: enrichViewDefinition(results[0].definition)
      });
    } catch (error: any) {
      logger.error('Failed to fetch view:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch view',
        detail: error?.message || String(error)
      });
    }
  });

  /**
   * Build WHERE clauses from domain filters.
   * Domain format: [["field", "operator", "value"], ...]
   * Operators: =, !=, >, <, >=, <=, like, ilike, in, not in, is null, is not null
   */
  function buildDomainClauses(
    domain: any[],
    params: any[],
    startParam: number
  ): { clauses: string[]; params: any[]; nextParam: number } {
    const clauses: string[] = []
    let paramCount = startParam

    const VALID_OPERATORS = ['=', '!=', '>', '<', '>=', '<=', 'like', 'ilike', 'in', 'not in', 'is null', 'is not null']
    const SAFE_FIELD = /^[a-zA-Z_][a-zA-Z0-9_.]*$/

    for (const condition of domain) {
      if (!Array.isArray(condition) || condition.length < 2) continue

      const [field, operator, value] = condition
      const op = String(operator).toLowerCase()

      if (!SAFE_FIELD.test(field)) continue
      if (!VALID_OPERATORS.includes(op)) continue

      if (op === 'is null') {
        clauses.push(`${field} IS NULL`)
      } else if (op === 'is not null') {
        clauses.push(`${field} IS NOT NULL`)
      } else if (op === 'in' || op === 'not in') {
        const arr = Array.isArray(value) ? value : [value]
        const placeholders = arr.map(() => { paramCount++; return `$${paramCount}` })
        clauses.push(`${field} ${op === 'in' ? 'IN' : 'NOT IN'} (${placeholders.join(', ')})`)
        params.push(...arr)
      } else if (op === 'like' || op === 'ilike') {
        paramCount++
        clauses.push(`${field} ${op.toUpperCase()} $${paramCount}`)
        params.push(value)
      } else if (op === '!=') {
        paramCount++
        clauses.push(`${field} != $${paramCount}`)
        params.push(value)
      } else {
        paramCount++
        clauses.push(`${field} ${op} $${paramCount}`)
        params.push(value)
      }
    }

    return { clauses, params, nextParam: paramCount }
  }

  // Get actions bound to a model (optionally filtered by view type)
  router.get('/api/actions/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params
      const { viewType } = req.query
      const ActionModel = getModelFromRegistry('actions')
      if (!ActionModel) {
        return res.json({ success: true, data: [] })
      }

      // Normalize model name to PascalCase for matching
      const normalizedModel = model.charAt(0).toUpperCase() + model.slice(1)

      const actions = await ActionModel.findAll({
        where: { bindingModel: normalizedModel, isActive: true },
        orderBy: { sequence: 'asc' }
      })

      // Filter by view type if specified
      let filtered = actions as any[]
      if (viewType) {
        filtered = filtered.filter((a: any) => {
          if (!a.bindingViewTypes || a.bindingViewTypes.length === 0) return true
          return a.bindingViewTypes.includes(String(viewType))
        })
      }

      res.json({ success: true, data: filtered })
    } catch (error) {
      logger.error('Failed to fetch actions:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch actions' })
    }
  })

  // Model data API - supports search, domain filters, pagination, sorting
  router.get('/api/data/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const { page = 1, limit = 20, sort, filter, search, domain, search_fields } = req.query;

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

      const pageNum = Number(page);
      const limitNum = Math.min(Number(limit), 100);

      // If no search and no domain, use the simple path
      const hasSearch = search && String(search).trim().length > 0;
      const hasDomain = domain && String(domain).trim().length > 0;

      if (!hasSearch && !hasDomain) {
        const where = filter ? JSON.parse(filter as string) : undefined;
        const [data, total] = await Promise.all([
          ModelClass.findAll({
            limit: limitNum,
            offset: (pageNum - 1) * limitNum,
            orderBy: sort ? JSON.parse(sort as string) : undefined,
            where
          }),
          ModelClass.count(where)
        ]);

        const totalPages = Math.ceil(total / limitNum);
        return res.json({
          success: true,
          data,
          meta: { total, page: pageNum, limit: limitNum, pages: totalPages, hasNext: pageNum < totalPages, hasPrevious: pageNum > 1 }
        });
      }

      // Advanced search path - build raw SQL for ILIKE + domain support
      const tableName = ModelClass.getTableName();
      const extraParams: any[] = [];
      const whereParts: string[] = [];
      let paramCounter = 0;

      // Multi-tenant
      if (ModelClass.options?.multiTenant !== false) {
        // TenantContext is handled by findAll, but for raw query we skip it for now
        // and use findAll approach with extended where
      }

      // Text search (ILIKE across string-like fields)
      if (hasSearch) {
        const searchStr = `%${String(search).trim()}%`;
        // Determine searchable fields from model schema or search_fields param
        let searchableFields: string[] = [];

        if (search_fields) {
          searchableFields = String(search_fields).split(',').map(f => f.trim());
        } else if (ModelClass.schema) {
          const TEXT_TYPES = ['string', 'text', 'char', 'varchar', 'email', 'phone', 'url', 'slug']
          for (const [fieldName, fieldDef] of Object.entries(ModelClass.schema) as [string, any][]) {
            if (TEXT_TYPES.includes(fieldDef.type)) {
              searchableFields.push(fieldName);
            }
          }
        }

        if (searchableFields.length > 0) {
          const searchClauses = searchableFields.map((field) => {
            paramCounter++;
            extraParams.push(searchStr);
            return `${field} ILIKE $${paramCounter}`;
          });
          whereParts.push(`(${searchClauses.join(' OR ')})`);
        }
      }

      // Domain filters
      if (hasDomain) {
        try {
          const domainArr = JSON.parse(String(domain));
          if (Array.isArray(domainArr)) {
            const { clauses, nextParam } = buildDomainClauses(domainArr, extraParams, paramCounter);
            paramCounter = nextParam;
            whereParts.push(...clauses);
          }
        } catch (e) {
          logger.warn('Invalid domain filter format:', domain);
        }
      }

      // Legacy filter param
      if (filter) {
        try {
          const filterObj = JSON.parse(filter as string);
          for (const [field, value] of Object.entries(filterObj)) {
            paramCounter++;
            if (value === null) {
              whereParts.push(`${field} IS NULL`);
            } else {
              whereParts.push(`${field} = $${paramCounter}`);
              extraParams.push(value);
            }
          }
        } catch (e) {
          logger.warn('Invalid filter format:', filter);
        }
      }

      // Build final SQL manually for search queries
      let sql = `SELECT * FROM ${tableName}`;
      let countSql = `SELECT COUNT(*) as count FROM ${tableName}`;

      // Add soft delete baseline (same as BaseModel does)
      const baseClauses: string[] = [];
      if (ModelClass.options?.softDelete !== false) {
        baseClauses.push('deleted_at IS NULL');
      }

      const allClauses = [...baseClauses, ...whereParts];
      const allParams = [...extraParams];

      if (allClauses.length > 0) {
        const whereStr = ` WHERE ${allClauses.join(' AND ')}`;
        sql += whereStr;
        countSql += whereStr;
      }

      // Sorting
      if (sort) {
        try {
          const sortObj = JSON.parse(sort as string);
          const orderClauses = Object.entries(sortObj)
            .map(([field, dir]) => `${field} ${String(dir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC'}`);
          if (orderClauses.length > 0) {
            sql += ` ORDER BY ${orderClauses.join(', ')}`;
          }
        } catch (e) {
          // Ignore invalid sort
        }
      }

      // Pagination
      paramCounter++;
      sql += ` LIMIT $${paramCounter}`;
      allParams.push(limitNum);

      paramCounter++;
      sql += ` OFFSET $${paramCounter}`;
      allParams.push((pageNum - 1) * limitNum);

      // Execute
      const rawData = await db.getMany(sql, allParams);
      const data = ModelClass.transformRows(rawData);

      // Count query uses only the WHERE params (not LIMIT/OFFSET)
      const countParams = allParams.slice(0, allParams.length - 2);
      const countResult = await db.getOne<{ count: string }>(countSql, countParams);
      const total = parseInt(countResult?.count || '0', 10);

      const totalPages = Math.ceil(total / limitNum);

      res.json({
        success: true,
        data,
        meta: { total, page: pageNum, limit: limitNum, pages: totalPages, hasNext: pageNum < totalPages, hasPrevious: pageNum > 1 }
      });
    } catch (error) {
      logger.error('Failed to fetch data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch data'
      });
    }
  });

  router.get('/api/data/:model/:id', async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;

      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`
        });
      }

      const record = await ModelClass.findById(id);

      if (!record) {
        return res.status(404).json({
          success: false,
          error: 'Record not found'
        });
      }

      res.json({
        success: true,
        data: record
      });
    } catch (error) {
      logger.error('Failed to fetch record:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to fetch record'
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

  // PATCH /api/data/:model/:id — partial update (same as PUT, for drag-and-drop etc.)
  router.patch('/api/data/:model/:id', async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;
      const data = req.body;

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

  // Toggle app status (activate / deactivate)
  router.patch('/api/apps/:code/toggle', async (req: Request, res: Response) => {
    try {
      const { code } = req.params
      const AppModel = getModelFromRegistry('apps')
      if (!AppModel) {
        return res.status(500).json({ success: false, error: 'App model not registered' })
      }
      const results = await AppModel.findAll({ where: { code }, limit: 1 })
      if (results.length === 0) {
        return res.status(404).json({ success: false, error: 'App not found' })
      }
      const app = results[0] as any
      const newStatus = app.status === 'active' ? 'inactive' : 'active'
      await AppModel.update(app.id, { status: newStatus })
      res.json({ success: true, message: `App ${newStatus === 'active' ? 'activated' : 'deactivated'} successfully` })
    } catch (error) {
      logger.error('Failed to toggle app:', error)
      res.status(500).json({ success: false, error: 'Failed to toggle app' })
    }
  })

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
      // The server runs from /modules/web — go up to the project root
      const projectRoot = process.cwd().endsWith('/modules/web') ?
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

  // ── Notification API routes ──
  router.get('/api/notifications/me', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))
      const limit = Math.min(Number(req.query.limit) || 30, 100)
      const offset = Number(req.query.offset) || 0

      const NotifModel = getModelFromRegistry('notifications')
      if (!NotifModel) {
        return res.json({ success: true, data: [] })
      }

      const data = await NotifModel.findAll({
        where: { user_id: decoded.userId },
        orderBy: { created_at: 'desc' },
        limit,
        offset,
      })

      res.json({ success: true, data })
    } catch (error) {
      logger.error('Failed to fetch notifications:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch notifications' })
    }
  })

  router.get('/api/notifications/me/count', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))

      const NotifModel = getModelFromRegistry('notifications')
      if (!NotifModel) {
        return res.json({ success: true, count: 0 })
      }

      const count = await NotifModel.count({ user_id: decoded.userId, is_read: false })
      res.json({ success: true, count })
    } catch (error: any) {
      if (error.message?.includes('Session not found') || error.message?.includes('expired') || error.message?.includes('Invalid token')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      logger.error('Failed to fetch unread count:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch unread count' })
    }
  })

  router.post('/api/notifications/:id/read', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))
      const { id } = req.params

      const NotifModel = getModelFromRegistry('notifications')
      if (!NotifModel) {
        return res.status(404).json({ success: false, error: 'Notification model not found' })
      }

      const record = await NotifModel.findById(id)
      if (!record || (record as any).user_id !== decoded.userId) {
        return res.status(404).json({ success: false, error: 'Notification not found' })
      }

      await NotifModel.update(id, { is_read: true, read_at: new Date().toISOString() })
      res.json({ success: true })
    } catch (error) {
      logger.error('Failed to mark notification read:', error)
      res.status(500).json({ success: false, error: 'Failed to mark read' })
    }
  })

  router.post('/api/notifications/read-all', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))

      const sql = `UPDATE notifications SET is_read = true, read_at = NOW() WHERE user_id = $1 AND is_read = false`
      await db.execute(sql, [decoded.userId])
      res.json({ success: true })
    } catch (error) {
      logger.error('Failed to mark all read:', error)
      res.status(500).json({ success: false, error: 'Failed to mark all read' })
    }
  })

  // ── Follower API routes ──
  router.get('/api/followers/:model/:recordId', async (req: Request, res: Response) => {
    try {
      const { model: modelParam, recordId } = req.params
      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, modelParam)
      const tableName = ModelClass ? ModelClass.getTableName() : modelParam.toLowerCase()

      const FollowerModel = getModelFromRegistry('mail_followers')
      if (!FollowerModel) {
        return res.json({ success: true, data: [] })
      }

      const sql = `
        SELECT mf.*, u.username, u.displayname
        FROM mail_followers mf
        LEFT JOIN users u ON u.id = mf.user_id
        WHERE mf.model = $1 AND mf.record_id = $2
      `
      const followers = await db.getMany(sql, [tableName, recordId])
      res.json({ success: true, data: followers })
    } catch (error) {
      logger.error('Failed to fetch followers:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch followers' })
    }
  })

  router.post('/api/followers/:model/:recordId', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))
      const { model: modelParam, recordId } = req.params
      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, modelParam)
      const tableName = ModelClass ? ModelClass.getTableName() : modelParam.toLowerCase()

      const FollowerModel = getModelFromRegistry('mail_followers')
      if (!FollowerModel) {
        return res.status(500).json({ success: false, error: 'Follower model not registered' })
      }

      // Check if already following
      const existing = await FollowerModel.findAll({
        where: { model: tableName, record_id: recordId, user_id: decoded.userId },
        limit: 1,
      })
      if ((existing as any[]).length > 0) {
        return res.json({ success: true, message: 'Already following' })
      }

      await FollowerModel.create({
        model: tableName,
        record_id: recordId,
        user_id: decoded.userId,
      })
      res.json({ success: true, message: 'Now following' })
    } catch (error) {
      logger.error('Failed to follow:', error)
      res.status(500).json({ success: false, error: 'Failed to follow' })
    }
  })

  router.delete('/api/followers/:model/:recordId', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))
      const { model: modelParam, recordId } = req.params
      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, modelParam)
      const tableName = ModelClass ? ModelClass.getTableName() : modelParam.toLowerCase()

      const sql = `DELETE FROM mail_followers WHERE model = $1 AND record_id = $2 AND user_id = $3`
      await db.execute(sql, [tableName, recordId, decoded.userId])
      res.json({ success: true, message: 'Unfollowed' })
    } catch (error) {
      logger.error('Failed to unfollow:', error)
      res.status(500).json({ success: false, error: 'Failed to unfollow' })
    }
  })

  // ── Channel message API routes ──
  router.get('/api/channels/:channelId/messages', async (req: Request, res: Response) => {
    try {
      const { channelId } = req.params
      const limit = Math.min(Number(req.query.limit) || 50, 200)
      const offset = Number(req.query.offset) || 0

      const sql = `
        SELECT mm.*, u.username as author_name, u.displayname as author_display_name
        FROM mail_messages mm
        LEFT JOIN users u ON u.id = mm.author_id
        WHERE mm.channel_id = $1 AND mm.deleted_at IS NULL
        ORDER BY mm.created_at ASC
        LIMIT $2 OFFSET $3
      `
      const messages = await db.getMany(sql, [channelId, limit, offset])
      res.json({ success: true, data: messages })
    } catch (error) {
      logger.error('Failed to fetch channel messages:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch messages' })
    }
  })

  router.post('/api/channels/:channelId/messages', async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization
      if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Unauthorized' })
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7))
      const { channelId } = req.params
      const { body, subject } = req.body

      if (!body?.trim()) {
        return res.status(400).json({ success: false, error: 'Message body is required' })
      }

      const MsgModel = getModelFromRegistry('mail_messages')
      if (!MsgModel) {
        return res.status(500).json({ success: false, error: 'MailMessage model not registered' })
      }

      const message = await MsgModel.create({
        subject: subject || null,
        body: body.trim(),
        message_type: 'internal',
        author_id: decoded.userId,
        channel_id: channelId,
        status: 'sent',
      })

      res.json({ success: true, data: message })
    } catch (error) {
      logger.error('Failed to post channel message:', error)
      res.status(500).json({ success: false, error: 'Failed to post message' })
    }
  })

  // ── Chatter API: Fetch timeline for a record ──
  router.get('/api/chatter/:model/:recordId', async (req: Request, res: Response) => {
    try {
      const { model: modelParam, recordId } = req.params
      const limit = Math.min(Number(req.query.limit) || 50, 200)

      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, modelParam)
      const tableName = ModelClass ? ModelClass.getTableName() : modelParam.toLowerCase()

      // 1. Fetch audit logs for this record
      let auditLogs: any[] = []
      try {
        const auditSql = `
          SELECT al.*, u.username as author_name, u.displayname as author_display_name
          FROM audit_logs al
          LEFT JOIN users u ON u.id = al.user_id
          WHERE al.entity_type = $1 AND al.entity_id = $2
          ORDER BY al.created_at DESC
          LIMIT $3
        `
        auditLogs = await db.getMany(auditSql, [tableName, recordId, limit])
      } catch {
        // audit_logs table may not exist if ENABLE_AUDIT_LOG is false
      }

      // 2. Fetch log messages for this record
      let messages: any[] = []
      try {
        const msgSql = `
          SELECT lm.*, u.username as author_name, u.displayname as author_display_name
          FROM log_messages lm
          LEFT JOIN users u ON u.id = lm.author_id
          WHERE lm.model = $1 AND lm.record_id = $2 AND lm.deleted_at IS NULL
          ORDER BY lm.created_at DESC
          LIMIT $3
        `
        messages = await db.getMany(msgSql, [tableName, recordId, limit])
      } catch {
        // log_messages table may not exist yet
      }

      // 3. Merge and sort by date (newest first)
      const timeline = [
        ...auditLogs.map((log: any) => ({
          id: log.id,
          type: 'audit' as const,
          action: log.action,
          old_value: log.old_value,
          new_value: log.new_value,
          author_name: log.author_display_name || log.author_name || 'System',
          user_id: log.user_id,
          created_at: log.created_at,
        })),
        ...messages.map((msg: any) => ({
          id: msg.id,
          type: 'message' as const,
          message_type: msg.type,
          body: msg.body,
          author_name: msg.author_display_name || msg.author_name || 'Unknown',
          user_id: msg.author_id,
          parent_id: msg.parent_id,
          created_at: msg.created_at,
        })),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

      res.json({ success: true, data: timeline })
    } catch (error) {
      logger.error('Failed to fetch chatter data:', error)
      res.status(500).json({ success: false, error: 'Failed to fetch chatter data' })
    }
  })

  // ── Chatter API: Post a message/note ──
  router.post('/api/chatter/:model/:recordId', async (req: Request, res: Response) => {
    try {
      const { model: modelParam, recordId } = req.params
      const { body, type = 'note', parent_id } = req.body

      if (!body || !body.trim()) {
        return res.status(400).json({ success: false, error: 'Message body is required' })
      }

      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, modelParam)
      const tableName = ModelClass ? ModelClass.getTableName() : modelParam.toLowerCase()

      // Get user ID from auth token
      let authorId: string | null = null
      const authHeader = req.headers.authorization
      if (authHeader?.startsWith('Bearer ')) {
        try {
          const decoded = await AuthService.verifyToken(authHeader.substring(7))
          authorId = decoded.userId
        } catch {
          // Continue without author
        }
      }

      const LogMessageModel = models.get('log_messages')
      if (!LogMessageModel) {
        return res.status(500).json({ success: false, error: 'LogMessage model not registered' })
      }

      const message = await LogMessageModel.create({
        model: tableName,
        record_id: recordId,
        type,
        body: body.trim(),
        author_id: authorId,
        parent_id: parent_id || null,
      })

      // Notify followers via MailService (fire and forget)
      if (authorId) {
        try {
          const { MailService } = await import('@tedred/module-mail')
          await MailService.postMessage({
            model: tableName,
            record_id: recordId,
            body: body.trim(),
            author_id: authorId,
          })
        } catch {
          // Mail module may not be available
        }
      }

      res.json({ success: true, data: message })
    } catch (error) {
      logger.error('Failed to post chatter message:', error)
      res.status(500).json({ success: false, error: 'Failed to post message' })
    }
  })

  // ── Dev Mode: Model introspection API ──
  router.get('/api/dev/model/:model', async (req: Request, res: Response) => {
    try {
      const { model } = req.params
      const models = ModelRegistry.getAllModels()
      const ModelClass = resolveModel(models, model)

      if (!ModelClass) {
        return res.status(404).json({ success: false, error: `Model ${model} not found` })
      }

      const tableName = ModelClass.getTableName()
      const schema = ModelClass.schema || {}
      const options = ModelClass.options || {}

      // Build field info
      const fields: Record<string, any> = {}
      for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
        fields[fieldName] = {
          type: def.type,
          required: !!def.required,
          unique: !!def.unique,
          primary: !!def.primary,
          virtual: !!def.virtual,
          translate: !!def.translate,
          compute: def.compute || null,
          depends: def.depends || null,
          reference: def.reference || null,
          enum: def.enum || null,
          selection: def.selection || null,
          default: def.default !== undefined ? String(def.default) : null,
        }
      }

      // Build API endpoints grouped by type
      const prefix = '/api/v1'
      const endpoint = `${prefix}/${tableName}`

      const restEndpoints = [
        { method: 'GET', path: endpoint, description: 'List records (paginated)' },
        { method: 'POST', path: endpoint, description: 'Create record' },
        { method: 'GET', path: `${endpoint}/:id`, description: 'Get record by ID' },
        { method: 'PUT', path: `${endpoint}/:id`, description: 'Full update' },
        { method: 'PATCH', path: `${endpoint}/:id`, description: 'Partial update' },
        { method: 'DELETE', path: `${endpoint}/:id`, description: 'Delete record' },
        { method: 'GET', path: `${endpoint}/count`, description: 'Count records' },
        { method: 'POST', path: `${endpoint}/bulk`, description: 'Bulk operations' },
        { method: 'GET', path: `${endpoint}/actions`, description: 'List server actions' },
        { method: 'POST', path: `${endpoint}/action/:method`, description: 'Execute server action' },
        { method: 'POST', path: `${endpoint}/onchange`, description: 'Trigger onchange' },
        { method: 'POST', path: `${endpoint}/report/execute`, description: 'Execute report' },
        { method: 'POST', path: `${endpoint}/report/export`, description: 'Export report (PDF/Excel/CSV)' },
        { method: 'POST', path: `${endpoint}/export`, description: 'Simple list export' },
      ]

      const webEndpoints = [
        { method: 'GET', path: `/api/data/${tableName}`, description: 'List with search, domain, pagination' },
        { method: 'GET', path: `/api/data/${tableName}/:id`, description: 'Get by ID' },
        { method: 'POST', path: `/api/data/${tableName}`, description: 'Create record' },
        { method: 'PUT', path: `/api/data/${tableName}/:id`, description: 'Update record' },
        { method: 'PATCH', path: `/api/data/${tableName}/:id`, description: 'Partial update' },
        { method: 'DELETE', path: `/api/data/${tableName}/:id`, description: 'Delete record' },
      ]

      // Build GraphQL schema preview from fields
      const graphqlFieldLines: string[] = []
      for (const [fieldName, def] of Object.entries(schema) as [string, any][]) {
        let gqlType = 'String'
        switch (def.type) {
          case 'integer': case 'bigint': case 'smallint': case 'serial': case 'bigserial': case 'number': gqlType = 'Int'; break
          case 'decimal': case 'numeric': case 'real': case 'float': case 'double': case 'money': gqlType = 'Float'; break
          case 'boolean': gqlType = 'Boolean'; break
          case 'uuid': case 'relation': gqlType = 'ID'; break
          case 'json': case 'jsonb': gqlType = 'JSON'; break
          case 'date': gqlType = 'Date'; break
          case 'datetime': case 'timestamp': case 'timestamptz': gqlType = 'DateTime'; break
        }
        if (def.required) gqlType += '!'
        graphqlFieldLines.push(`  ${fieldName}: ${gqlType}`)
      }
      const graphqlSchema = `type ${ModelClass.name} {\n  id: ID!\n${graphqlFieldLines.join('\n')}\n}\n\ntype Query {\n  ${tableName}(id: ID!): ${ModelClass.name}\n  all${ModelClass.name}s(limit: Int, offset: Int, where: JSON): [${ModelClass.name}!]!\n  ${tableName}Count(where: JSON): Int!\n}\n\ntype Mutation {\n  create${ModelClass.name}(input: ${ModelClass.name}Input!): ${ModelClass.name}!\n  update${ModelClass.name}(id: ID!, input: ${ModelClass.name}Input!): ${ModelClass.name}\n  delete${ModelClass.name}(id: ID!): Boolean!\n}`

      // Combine all into endpoints object keyed by API type
      const endpoints = restEndpoints

      // Workflow info
      const workflow = ModelClass.workflow ? {
        field: ModelClass.workflow.field,
        states: ModelClass.workflow.states,
        transitions: ModelClass.workflow.transitions?.map((t: any) => ({
          from: t.from, to: t.to, label: t.label, groups: t.groups,
        })),
      } : null

      // Actions info
      const actions = ModelClass.actions || {}

      // Onchange info
      const onchange = ModelClass.onchange || {}

      // Model options
      const modelOptions = {
        tableName,
        timestamps: options.timestamps !== false,
        softDelete: options.softDelete !== false,
        multiTenant: options.multiTenant !== false,
        audit: options.audit !== false,
        acl: options.acl !== false,
        cache: options.cache !== false,
      }

      res.json({
        success: true,
        data: {
          className: ModelClass.name,
          tableName,
          options: modelOptions,
          fields,
          endpoints,
          webEndpoints,
          graphqlSchema,
          workflow,
          actions,
          onchange,
        }
      })
    } catch (error) {
      logger.error('Dev model introspection failed:', error)
      res.status(500).json({ success: false, error: 'Failed to introspect model' })
    }
  })

  // ── Dev Mode: GraphQL execution endpoint ──
  router.post('/api/dev/graphql', async (req: Request, res: Response) => {
    try {
      const { query, variables, operationName } = req.body
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ success: false, error: 'Missing query string' })
      }
      const result = await executeGraphQL({ query, variables, operationName })
      res.json({ success: true, ...result })
    } catch (error: any) {
      logger.error('GraphQL execution failed:', error)
      res.status(500).json({ success: false, errors: [{ message: error.message || 'Execution failed' }] })
    }
  })

  // ── Dev Mode: GraphQL SDL schema ──
  router.get('/api/dev/graphql/schema', (_req: Request, res: Response) => {
    try {
      const sdl = getSchemaSDL()
      res.json({ success: true, schema: sdl })
    } catch (error: any) {
      logger.error('GraphQL schema generation failed:', error)
      res.status(500).json({ success: false, error: error.message })
    }
  })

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