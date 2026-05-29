import { Application, Router, Request, Response } from "express";
import {
  Logger,
  AddonLoader,
  TenantContext,
  ModelRegistry,
  db,
  enrichViewDefinition,
  executeGraphQL,
  getSchemaSDL,
  eventBus,
  getGrpcClient,
  getLocalGrpcEndpoint,
  onServerError,
  ServiceRegistry,
  gatewayProxy,
  ViewMerger,
  handleSearch,
  TenantPoolManager,
  TenantRegistry,
  tenantResolverMiddleware,
  config,
} from "@buildlish/core";
import type { ServiceManifest } from "@buildlish/core";
import { AuthService } from "@buildlish/module-base";
import path from "path";

const logger = new Logger("WebModule");

/**
 * Resolves a model name (class name, table name, or singular) to a registered ModelClass.
 * Tries multiple naming conventions to find the right model in the registry.
 */
function resolveModel(
  models: Map<string, any>,
  model: string,
): any | undefined {
  const lower = model.toLowerCase();

  // 1. Exact match (e.g. "companies" → "companies")
  let ModelClass = models.get(lower);
  if (ModelClass) return ModelClass;

  // 2. Proper pluralization (e.g. "company" → "companies", "branch" → "branches")
  const plural = pluralize(lower);
  ModelClass = models.get(plural);
  if (ModelClass) return ModelClass;

  // 3. Simple append 's' (e.g. "user" → "users")
  ModelClass = models.get(lower + "s");
  if (ModelClass) return ModelClass;

  // 4. PascalCase → snake_case (e.g. "WebPage" → "web_pages", "WebTheme" → "web_themes")
  const snake = model.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
  ModelClass = models.get(snake);
  if (ModelClass) return ModelClass;
  ModelClass = models.get(pluralize(snake));
  if (ModelClass) return ModelClass;
  ModelClass = models.get(snake + "s");
  if (ModelClass) return ModelClass;

  // 5. Try match by class name (e.g. "Company" → Company.name === "Company")
  for (const [, value] of models) {
    if (value.name === model || value.name?.toLowerCase() === lower) {
      return value;
    }
  }

  // 6. Try match by table name containing the model name (e.g. "Vehicle" → "alromaih_vehicles")
  const snakePlural = pluralize(snake);
  for (const [tableName, value] of models) {
    if (
      tableName.endsWith("_" + snakePlural) ||
      tableName.endsWith("_" + snake)
    ) {
      return value;
    }
  }

  return undefined;
}

/**
 * Simple English pluralization for model name resolution.
 */
function pluralize(name: string): string {
  if (
    name.endsWith("y") &&
    !name.endsWith("ay") &&
    !name.endsWith("ey") &&
    !name.endsWith("oy") &&
    !name.endsWith("uy")
  ) {
    return name.slice(0, -1) + "ies";
  }
  if (
    name.endsWith("s") ||
    name.endsWith("x") ||
    name.endsWith("z") ||
    name.endsWith("ch") ||
    name.endsWith("sh")
  ) {
    return name + "es";
  }
  return name + "s";
}

export async function initializeWebModule(app: Application): Promise<void> {
  logger.info("Initializing web module...");

  // ── Database-per-tenant initialization ──
  if (config.getTenantStrategy() === 'database') {
    const systemDbUrl = process.env.DATABASE_URL
    if (systemDbUrl) {
      TenantPoolManager.initSystemPool(systemDbUrl)
      await TenantRegistry.ensureSystemTable()
      logger.info('Multi-database tenant mode enabled')
    }
  }

  const router = Router();

  // ── Tenant resolver middleware (database-per-tenant) ──
  // Must come before locale/auth middleware so req.tenantId is available
  router.use(tenantResolverMiddleware());

  // ── Locale middleware — wraps every request in TenantContext with locale ──
  router.use((req: Request, _res: Response, next: any) => {
    // 1. Explicit header override
    let locale = (req.headers["x-locale"] as string) || "";
    // 2. Normalize dashes → underscores (e.g. en-US → en_US)
    locale = locale.replace("-", "_");
    // 3. Fallback to default
    if (!locale) locale = "en_US";

    // When TENANT_STRATEGY=database, tenantId is set by tenantResolverMiddleware
    const tenantId = (req as any).tenantId ||
      process.env.DEFAULT_TENANT_ID || "00000000-0000-0000-0000-000000000000";
    TenantContext.run({ tenantId, locale }, () => {
      next();
    });
  });

  // ── Internal service registration endpoints (microservices) ──
  const internalSecret = process.env.INTERNAL_SECRET || "";

  function verifyInternalSecret(req: Request, res: Response): boolean {
    if (!internalSecret) return true; // No secret configured — allow
    const reqSecret = req.headers["x-internal-secret"] as string;
    if (reqSecret !== internalSecret) {
      res
        .status(403)
        .json({ success: false, error: "Invalid internal secret" });
      return false;
    }
    return true;
  }

  // POST /internal/services/register — remote service announces itself
  app.post(
    "/internal/services/register",
    async (req: Request, res: Response) => {
      try {
        if (!verifyInternalSecret(req, res)) return;

        const manifest = req.body as ServiceManifest;
        if (!manifest.code || !manifest.baseUrl || !manifest.models) {
          return res.status(400).json({
            success: false,
            error: "Missing required fields: code, baseUrl, models",
          });
        }

        // Register in ServiceRegistry
        ServiceRegistry.register(manifest);

        // Seed app, menus, views from manifest into DB
        await seedRemoteServiceData(manifest);

        // Run initial health check
        await ServiceRegistry.checkHealth(manifest.code);

        logger.info(
          `Remote service registered: ${manifest.code} → ${manifest.baseUrl}`,
        );
        res.json({
          success: true,
          message: `Service "${manifest.code}" registered`,
        });
      } catch (error: any) {
        logger.error("Service registration failed:", error);
        res.status(500).json({
          success: false,
          error: error.message || "Registration failed",
        });
      }
    },
  );

  // DELETE /internal/services/:code — deregister a service
  app.delete(
    "/internal/services/:code",
    async (req: Request, res: Response) => {
      try {
        if (!verifyInternalSecret(req, res)) return;

        const { code } = req.params;
        const removed = ServiceRegistry.unregister(code);

        if (!removed) {
          return res
            .status(404)
            .json({ success: false, error: `Service "${code}" not found` });
        }

        logger.info(`Remote service deregistered: ${code}`);
        res.json({ success: true, message: `Service "${code}" deregistered` });
      } catch (error: any) {
        logger.error("Service deregistration failed:", error);
        res.status(500).json({ success: false, error: error.message });
      }
    },
  );

  // GET /internal/services — list registered services + health
  app.get("/internal/services", async (_req: Request, res: Response) => {
    res.json({ success: true, data: ServiceRegistry.getSummary() });
  });

  // POST /internal/services/verify — test connectivity from a remote service
  app.post("/internal/services/verify", async (req: Request, res: Response) => {
    // Verify internal secret
    if (internalSecret && req.headers["x-internal-secret"] !== internalSecret) {
      return res
        .status(403)
        .json({ success: false, error: "Invalid internal secret" });
    }

    const totalModules = ModelRegistry.list().length;
    const remoteServices = ServiceRegistry.getSummary();

    res.json({
      success: true,
      gateway: "Buildlish",
      version: "1.0.0",
      models: totalModules,
      services: remoteServices.length,
      timestamp: new Date().toISOString(),
    });
  });

  // Start periodic health checks for remote services
  ServiceRegistry.startHealthChecks();

  // ── Public federation read endpoints (auth-protected via apiAuthenticate) ──
  // Frontends use these to render the federation admin dashboard.
  // POST/DELETE remain on /internal/services/* and require the internal secret.
  const { apiAuthenticate, Saga } = await import("@buildlish/core");

  // GET /api/v1/services — list registered services + health
  app.get(
    "/api/v1/services",
    apiAuthenticate,
    async (_req: Request, res: Response) => {
      res.json({ success: true, data: ServiceRegistry.getSummary() });
    },
  );

  // GET /api/v1/sagas — list recent saga executions (last 50 by default)
  app.get(
    "/api/v1/sagas",
    apiAuthenticate,
    async (req: Request, res: Response) => {
      const limit = Math.max(1, Math.min(200, Number(req.query.limit) || 50));
      const sagas = await Saga.list(limit);
      res.json({ success: true, data: sagas });
    },
  );

  // GET /api/v1/sagas/:id — read a single saga's full state + step history
  app.get(
    "/api/v1/sagas/:id",
    apiAuthenticate,
    async (req: Request, res: Response) => {
      const saga = await Saga.get(req.params.id!);
      if (!saga) {
        return res
          .status(404)
          .json({ success: false, error: `Saga "${req.params.id}" not found` });
      }
      res.json({ success: true, data: saga });
    },
  );

  // POST /api/v1/saga_templates/:id/run — execute a stored SagaTemplate.
  // Body: { input?: Record<string, any>, traceId?: string }
  // Records run count + last result back on the template row.
  app.post(
    "/api/v1/saga_templates/:id/run",
    apiAuthenticate,
    async (req: Request, res: Response) => {
      try {
        const SagaTemplateModel = ModelRegistry.getAllModels().get(
          "saga_templates",
        ) as any;
        if (!SagaTemplateModel) {
          return res.status(503).json({
            success: false,
            error: "saga_templates model not registered",
          });
        }

        const template = await SagaTemplateModel.findById(req.params.id!);
        if (!template) {
          return res.status(404).json({
            success: false,
            error: `SagaTemplate "${req.params.id}" not found`,
          });
        }
        if (template.isActive === false) {
          return res.status(400).json({
            success: false,
            error: `SagaTemplate "${template.code}" is inactive`,
          });
        }

        const definition = template.definition;
        if (!definition?.name || !Array.isArray(definition.steps)) {
          return res.status(400).json({
            success: false,
            error: "SagaTemplate.definition must be { name, steps: [...] }",
          });
        }

        const input = { ...(template.defaultInput || {}), ...(req.body?.input || {}) };
        const traceId = req.body?.traceId || (req.headers["x-request-id"] as string | undefined);

        const result = await Saga.run(definition, input, { traceId });

        // Update template stats
        try {
          await SagaTemplateModel.update(template.id, {
            runCount: (template.runCount || 0) + 1,
            successCount: (template.successCount || 0) + (result.success ? 1 : 0),
            rollbackCount: (template.rollbackCount || 0) + (result.success ? 0 : 1),
            lastRunAt: new Date().toISOString(),
            lastSagaId: result.sagaId,
          });
        } catch {
          // Stats update is best-effort
        }

        res.json({ success: true, data: result });
      } catch (error: any) {
        logger.error("Saga template run failed:", error);
        res.status(500).json({
          success: false,
          error: error.message || "Saga template run failed",
        });
      }
    },
  );

  // ── Gateway proxy — intercepts /api/v1/:model for remote service models ──
  app.use(gatewayProxy(internalSecret));

  /**
   * Seeds app, menus, and views from a remote service manifest into the DB.
   * Uses the same pattern as ModuleLoader.seedFromManifest().
   */
  async function seedRemoteServiceData(
    manifest: ServiceManifest,
  ): Promise<void> {
    // Seed app
    if (manifest.app) {
      try {
        const AppModel = ModelRegistry.getAllModels().get("apps");
        if (AppModel) {
          const appData = {
            name: manifest.app.name || manifest.name,
            code: manifest.code,
            icon: manifest.app.icon,
            color: manifest.app.color,
            module: manifest.code,
            sequence: manifest.app.sequence,
            status: "active",
            category: manifest.app.category,
            description: manifest.app.description,
          };
          const existing: any[] = await AppModel.findAll({
            where: { code: appData.code },
            limit: 1,
          });
          if (existing.length === 0) {
            await AppModel.create(appData);
          } else {
            await AppModel.update(existing[0].id, appData);
          }
        }
      } catch (e: any) {
        logger.warn(
          `Failed to seed app for service ${manifest.code}: ${e.message}`,
        );
      }
    }

    // Seed menus
    if (manifest.menus && manifest.menus.length > 0) {
      try {
        const MenuModel = ModelRegistry.getAllModels().get("menus");
        const AppModel = ModelRegistry.getAllModels().get("apps");
        if (MenuModel) {
          let appId: string | null = null;
          if (AppModel) {
            const apps: any[] = await AppModel.findAll({
              where: { code: manifest.code },
              limit: 1,
            });
            appId = apps[0]?.id || null;
          }

          for (const menuDef of manifest.menus as any[]) {
            const isGroup = !!(menuDef.children && menuDef.children.length > 0);

            const upsertMenu = async (data: any): Promise<any> => {
              const existing: any[] = await MenuModel.findAll({
                where: { code: data.code },
                limit: 1,
              });
              if (existing.length === 0) return await MenuModel.create(data);
              const record = existing[0] as any;
              await MenuModel.update(record.id, data);
              return { ...record, ...data, id: record.id };
            };

            if (isGroup) {
              const group = await upsertMenu({
                name: menuDef.name,
                code: menuDef.code,
                sequence: menuDef.sequence,
                level: 0,
                type: "group",
                icon: menuDef.icon,
                is_active: true,
                app_id: appId,
                metadata: menuDef.metadata || { defaultOpen: false },
              });
              if (group) {
                for (const child of menuDef.children) {
                  await upsertMenu({
                    name: child.name,
                    code: child.code,
                    model: child.model,
                    view_id: child.view_id,
                    view_type: child.view_type,
                    icon: child.icon,
                    sequence: child.sequence,
                    parent_id: group.id,
                    app_id: appId,
                    level: 1,
                    type: "menu",
                    action_type: "view",
                    is_active: true,
                  });
                }
              }
            } else {
              await upsertMenu({
                name: menuDef.name,
                code: menuDef.code,
                model: menuDef.model,
                view_id: menuDef.view_id,
                view_type: menuDef.view_type,
                icon: menuDef.icon,
                sequence: menuDef.sequence,
                level: 0,
                type: "menu",
                action_type: menuDef.model ? "view" : undefined,
                is_active: true,
                app_id: appId,
              });
            }
          }
        }
      } catch (e: any) {
        logger.warn(
          `Failed to seed menus for service ${manifest.code}: ${e.message}`,
        );
      }
    }

    // Seed views
    if (manifest.views && manifest.views.length > 0) {
      try {
        const ViewModel = ModelRegistry.getAllModels().get("views");
        if (ViewModel) {
          for (const viewData of manifest.views) {
            const existing: any[] = await ViewModel.findAll({
              where: { id: viewData.id },
              limit: 1,
            });
            if (existing.length > 0) {
              await ViewModel.update(viewData.id, viewData);
            } else {
              await ViewModel.create(viewData);
            }
          }
        }
      } catch (e: any) {
        logger.warn(
          `Failed to seed views for service ${manifest.code}: ${e.message}`,
        );
      }
    }
  }

  // Password reset endpoint (for admin setup)
  router.post(
    "/api/auth/reset-password",
    async (req: Request, res: Response) => {
      try {
        const { userId, newPassword, adminKey } = req.body;

        // Validate admin key from environment (ADMIN_SETUP_KEY must be set)
        const validAdminKey = process.env.ADMIN_SETUP_KEY;
        if (!validAdminKey) {
          logger.error(
            "ADMIN_SETUP_KEY environment variable is not set. Password reset is disabled.",
          );
          return res.status(503).json({
            success: false,
            message:
              "Password reset is not configured. Set ADMIN_SETUP_KEY environment variable.",
          });
        }
        if (!adminKey || adminKey !== validAdminKey) {
          return res.status(403).json({
            success: false,
            message: "Invalid admin key",
          });
        }

        if (!userId || !newPassword) {
          return res.status(400).json({
            success: false,
            message: "User ID and new password are required",
          });
        }

        if (newPassword.length < 8) {
          return res.status(400).json({
            success: false,
            message: "Password must be at least 8 characters long",
          });
        }

        // Use AuthService to reset password
        await AuthService.resetPassword(userId, newPassword);

        res.json({
          success: true,
          message: "Password reset successfully",
        });
      } catch (error: any) {
        logger.error("Password reset failed:", error);
        res.status(500).json({
          success: false,
          message: error.message || "Password reset failed",
        });
      }
    },
  );

  // Authentication routes
  router.post("/api/auth/login", async (req: Request, res: Response) => {
    try {
      const { username, password, rememberMe } = req.body;

      if (!username || !password) {
        return res.status(400).json({
          success: false,
          message: "Username and password are required",
        });
      }

      // Get session metadata from request
      const metadata = {
        ipAddress: req.ip,
        userAgent: req.get("User-Agent"),
        device: req.get("User-Agent")?.includes("Mobile")
          ? "Mobile"
          : "Desktop",
        browser: req.get("User-Agent")?.includes("Chrome")
          ? "Chrome"
          : "Unknown",
      };

      // Use production AuthService
      const authResult = await AuthService.login(
        { username, password, rememberMe },
        metadata,
      );

      res.json({
        success: true,
        token: authResult.token,
        refreshToken: authResult.refreshToken,
        user: authResult.user,
        session: authResult.session,
      });
    } catch (error: any) {
      logger.error("Login failed:", error);
      res.status(401).json({
        success: false,
        message: error.message || "Authentication failed",
      });
    }
  });

  router.post("/api/auth/refresh", async (req: Request, res: Response) => {
    try {
      const { refreshToken } = req.body;

      if (!refreshToken) {
        return res.status(400).json({
          success: false,
          message: "Refresh token is required",
        });
      }

      // Use production AuthService
      const result = await AuthService.refreshToken(refreshToken);

      res.json({
        success: true,
        token: result.token,
        refreshToken: result.refreshToken,
      });
    } catch (error: any) {
      logger.error("Token refresh failed:", error);
      res.status(401).json({
        success: false,
        message: error.message || "Invalid or expired refresh token",
      });
    }
  });

  router.post("/api/auth/logout", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        const token = authHeader.substring(7);
        await AuthService.logout(token);
      }

      res.json({
        success: true,
        message: "Logged out successfully",
      });
    } catch (error: any) {
      logger.error("Logout failed:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Internal server error",
      });
    }
  });

  router.get("/api/auth/me", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          message: "No token provided",
        });
      }

      const token = authHeader.substring(7);

      // Verify token using production AuthService
      const payload = await AuthService.verifyToken(token);

      // Get user profile using production AuthService
      const user = await AuthService.getProfile(payload.userId);

      res.json({
        success: true,
        user: user,
      });
    } catch (error: any) {
      logger.error("Get user failed:", error);
      res.status(401).json({
        success: false,
        message: error.message || "Invalid token",
      });
    }
  });

  // PUT /api/auth/profile — update own profile
  router.put("/api/auth/profile", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res
          .status(401)
          .json({ success: false, message: "No token provided" });
      }

      const token = authHeader.substring(7);
      const payload = await AuthService.verifyToken(token);

      const UserModel = ModelRegistry.getAllModels().get("users");
      if (!UserModel) {
        return res
          .status(500)
          .json({ success: false, message: "User model not found" });
      }

      // Whitelist editable fields (matches user.modal view definition)
      const allowed = [
        "firstName",
        "lastName",
        "displayName",
        "email",
        "phone",
        "jobTitle",
        "languageId",
        "timezoneId",
      ];
      const updates: Record<string, any> = {};
      for (const key of allowed) {
        if (req.body[key] !== undefined) {
          updates[key] = req.body[key];
        }
      }

      if (Object.keys(updates).length === 0) {
        return res
          .status(400)
          .json({ success: false, message: "No valid fields to update" });
      }

      await UserModel.update(payload.userId, updates);
      const profile = await AuthService.getProfile(payload.userId);

      res.json({ success: true, data: profile });
    } catch (error: any) {
      logger.error("Update profile failed:", error);
      res.status(400).json({
        success: false,
        error: { message: error.message || "Update failed" },
      });
    }
  });

  // Helper: get model class from registry by table name
  function getModelFromRegistry(tableName: string): any {
    const models = ModelRegistry.getAllModels();
    return models.get(tableName);
  }

  // Get active languages for the current user's company (or all active if none configured)
  router.get("/api/company-languages", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        return res
          .status(401)
          .json({ success: false, error: "No token provided" });
      }
      const token = authHeader.substring(7);
      const payload = await AuthService.verifyToken(token);

      const LanguageModel = getModelFromRegistry("languages");
      if (!LanguageModel) {
        return res
          .status(500)
          .json({ success: false, error: "Language model not registered" });
      }

      // If user has a company, check for company-specific languages
      if (payload.companyId) {
        const CompanyModel = getModelFromRegistry("companies");
        if (CompanyModel) {
          const company = await CompanyModel.findById(payload.companyId);
          const langIds = company?.languageIds || company?.languageids;
          if (Array.isArray(langIds) && langIds.length > 0) {
            // Fetch only company's active languages
            const allLangs: any[] = await LanguageModel.findAll({
              where: { status: "active" },
              orderBy: { name: "asc" },
              limit: 200,
            });
            const langSet = new Set(langIds);
            const filtered = allLangs.filter((l: any) => langSet.has(l.id));
            return res.json({ success: true, data: filtered });
          }
        }
      }

      // Fallback: all active languages
      const langs = await LanguageModel.findAll({
        where: { status: "active" },
        orderBy: { name: "asc" },
        limit: 200,
      });
      res.json({ success: true, data: langs });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: error.message || "Failed to fetch languages",
      });
    }
  });

  // API routes
  router.get("/api/menus", async (req: Request, res: Response) => {
    try {
      const MenuModel = getModelFromRegistry("menus");
      if (!MenuModel) {
        return res
          .status(500)
          .json({ success: false, error: "Menu model not registered" });
      }
      const menus = await MenuModel.findAll({
        where: { is_active: true },
        orderBy: { sequence: "asc" },
        limit: 500,
      });

      res.json({
        success: true,
        data: menus,
      });
    } catch (error) {
      logger.error("Failed to fetch menus:", error);
      res.status(500).json({
        success: false,
        error: "Failed to fetch menus",
      });
    }
  });

  // In-memory view cache — all active views loaded once, refreshed every 2 minutes.
  // Views are pre-enriched at cache time so request handlers just filter + return.
  let _viewCache: { views: any[]; enriched: Map<string, any>; ts: number } | null = null;
  const VIEW_CACHE_TTL = 120_000;
  let _viewCachePromise: Promise<any[]> | null = null;

  async function getAllViewsCached(): Promise<any[]> {
    const now = Date.now();
    if (_viewCache && now - _viewCache.ts < VIEW_CACHE_TTL)
      return _viewCache.views;

    // Deduplicate concurrent cache-miss requests (thundering herd protection)
    if (_viewCachePromise) return _viewCachePromise;

    _viewCachePromise = (async () => {
      try {
        const ViewModel = getModelFromRegistry("views");
        if (!ViewModel) return [];

        const allViews: any[] = await ViewModel.findAll({
          where: { is_active: true },
          orderBy: { sequence: "asc" },
          limit: 500,
        });

        // Separate primary views from extension views
        const primary = allViews.filter((v) => v.mode !== "extension");
        const extensions = allViews.filter((v) => v.mode === "extension");

        // Merge extensions into their parent views
        if (extensions.length > 0) {
          for (const parent of primary) {
            const exts = extensions
              .filter((e) => e.inherit_id === parent.id)
              .sort((a, b) => (a.sequence || 10) - (b.sequence || 10));
            if (exts.length > 0) {
              parent.definition = ViewMerger.merge(parent.definition, exts);
            }
          }
        }

        // Pre-enrich all view definitions at cache time (not per request)
        const enrichedMap = new Map<string, any>();
        for (const v of primary) {
          const def = enrichViewDefinition(v.definition);
          if (!def.type) def.type = v.type;
          if (!def.id) def.id = v.id;
          if (!def.name) def.name = v.name;
          enrichedMap.set(v.id, def);
        }

        _viewCache = { views: primary, enriched: enrichedMap, ts: Date.now() };
        return primary;
      } finally {
        _viewCachePromise = null;
      }
    })();

    return _viewCachePromise;
  }

  /** Get a pre-enriched view definition by view ID (O(1) from cache). */
  function getEnrichedView(viewId: string): any | undefined {
    return _viewCache?.enriched.get(viewId);
  }

  /**
   * Resolve a model identifier to every form it could appear in across
   * the view catalog: class name ('JournalEntry'), table name
   * ('acc_journal_entries'), and lowercased class name ('journalentry'
   * — the convention used in view IDs).
   *
   * Without this, callers that already have the table name (e.g. URL
   * hash segments, post-translation API calls) can't find views that
   * were registered under the class name.
   */
  function resolveModelAliases(model: string): string[] {
    const aliases = new Set<string>([model, model.toLowerCase()]);
    const registry = ModelRegistry.getAll();
    // If `model` is a table name, find its class name and add both forms.
    const tableMatch = registry.get(model);
    if (tableMatch) {
      const cls = (tableMatch as any).name;
      if (cls) {
        aliases.add(cls);
        aliases.add(cls.toLowerCase());
      }
    }
    // If `model` is a class name, find its table name and add it too.
    for (const [tableName, cls] of registry) {
      if ((cls as any).name === model) {
        aliases.add(tableName);
        aliases.add(tableName.toLowerCase());
      }
    }
    return Array.from(aliases);
  }

  function findViewsForModel(views: any[], model: string): any[] {
    const aliases = resolveModelAliases(model);
    let matched = views.filter((v: any) => aliases.includes(v.model));
    if (matched.length === 0) {
      matched = views.filter((v: any) =>
        v.model && aliases.includes(v.model.toLowerCase()),
      );
    }
    if (matched.length === 0) {
      matched = views.filter((v: any) =>
        aliases.some((a) => v.id?.toLowerCase().startsWith(a.toLowerCase() + ".")),
      );
    }
    return matched;
  }

  // Get all views, optionally filtered by ?model= query param
  router.get("/api/views", async (req: Request, res: Response) => {
    try {
      const allViews = await getAllViewsCached();
      const model = (req.query.model || "") as string;
      const filtered = model ? findViewsForModel(allViews, model) : allViews;
      const definitions = filtered.map((v: any) => {
        // Use pre-enriched from cache, fallback to enriching on the fly
        const cached = getEnrichedView(v.id);
        if (cached) return { ...cached, _type: v.type, _id: v.id };
        return { ...enrichViewDefinition(v.definition), _type: v.type, _id: v.id };
      });
      res.json({ success: true, data: definitions });
    } catch (error: any) {
      logger.error("Failed to fetch views:", error);
      res.status(500).json({ success: false, error: "Failed to fetch views" });
    }
  });

  // Get all views for a model (DB-only)
  router.get("/api/views/:model", async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      if (!model) {
        res.status(400).json({ success: false, error: "model is required" });
        return;
      }
      const allViews = await getAllViewsCached();
      const matched = findViewsForModel(allViews, model);
      const definitions = matched.map((v: any) => {
        // Use pre-enriched from cache, fallback to enriching on the fly
        const cached = getEnrichedView(v.id);
        if (cached) return cached;
        const def = enrichViewDefinition(v.definition);
        if (!def.type) def.type = v.type;
        if (!def.id) def.id = v.id;
        if (!def.name) def.name = v.name;
        return def;
      });
      res.json({ success: true, data: definitions });
    } catch (error: any) {
      logger.error("Failed to fetch views:", error);
      res.status(500).json({ success: false, error: "Failed to fetch views" });
    }
  });

  // Get specific view for a model (DB-only)
  router.get("/api/views/:model/:type", async (req: Request, res: Response) => {
    try {
      const { model, type } = req.params;
      if (!model || !type) {
        return res
          .status(400)
          .json({ success: false, error: "model and type are required" });
      }
      const allViews = await getAllViewsCached();
      const aliases = resolveModelAliases(model);
      const lowerAliases = aliases.map((a) => a.toLowerCase());
      // Try every alias as a viewId (e.g. 'journalentry.form',
      // 'acc_journal_entries.form') before falling back to model-field
      // and prefix-based matching.
      const viewIdCandidates = lowerAliases.map((a) => `${a}.${type}`);

      const view =
        allViews.find((v: any) => viewIdCandidates.includes(v.id)) ||
        allViews.find(
          (v: any) => aliases.includes(v.model) && v.type === type,
        ) ||
        allViews.find(
          (v: any) =>
            v.model && lowerAliases.includes(v.model.toLowerCase()) && v.type === type,
        ) ||
        allViews.find(
          (v: any) =>
            v.type === type &&
            lowerAliases.some((a) => v.id?.toLowerCase().startsWith(a + ".")),
        );

      if (!view) {
        return res.status(404).json({
          success: false,
          error: `View ${model.toLowerCase()}.${type} not found`,
        });
      }

      // Use pre-enriched from cache, fallback to enriching on the fly
      const cached = getEnrichedView(view.id);
      const def = cached || enrichViewDefinition(view.definition);
      if (!def.type) def.type = view.type;
      if (!def.id) def.id = view.id;
      if (!def.name) def.name = view.name;
      res.json({ success: true, data: def });
    } catch (error: any) {
      logger.error("Failed to fetch view:", error);
      res.status(500).json({ success: false, error: "Failed to fetch view" });
    }
  });

  // Expose the registered-model map so the client can resolve a model
  // class name (e.g. "PaymentTerm") to its actual table name (e.g.
  // "acc_payment_terms") when building API URLs. ApiRouter mounts CRUD
  // endpoints by table name, so the client must use the same key.
  router.get("/api/registered_models", async (_req: Request, res: Response) => {
    try {
      const entries: Array<{ className: string; tableName: string }> = [];
      for (const [tableName, modelClass] of ModelRegistry.getAll()) {
        const className = (modelClass as any).name || tableName;
        entries.push({ className, tableName });
      }
      res.json({ success: true, data: entries });
    } catch (error: any) {
      logger.error("Failed to fetch registered models:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to fetch registered models" });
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
    startParam: number,
  ): { clauses: string[]; params: any[]; nextParam: number } {
    const clauses: string[] = [];
    let paramCount = startParam;

    const VALID_OPERATORS = [
      "=",
      "!=",
      ">",
      "<",
      ">=",
      "<=",
      "like",
      "ilike",
      "in",
      "not in",
      "is null",
      "is not null",
    ];
    const SAFE_FIELD = /^[a-zA-Z_][a-zA-Z0-9_.]*$/;

    for (const condition of domain) {
      if (!Array.isArray(condition) || condition.length < 2) continue;

      const [field, operator, value] = condition;
      const op = String(operator).toLowerCase();

      if (!SAFE_FIELD.test(field)) continue;
      if (!VALID_OPERATORS.includes(op)) continue;

      if (op === "is null") {
        clauses.push(`${field} IS NULL`);
      } else if (op === "is not null") {
        clauses.push(`${field} IS NOT NULL`);
      } else if (op === "in" || op === "not in") {
        const arr = Array.isArray(value) ? value : [value];
        const placeholders = arr.map(() => {
          paramCount++;
          return `$${paramCount}`;
        });
        clauses.push(
          `${field} ${op === "in" ? "IN" : "NOT IN"} (${placeholders.join(", ")})`,
        );
        params.push(...arr);
      } else if (op === "like" || op === "ilike") {
        paramCount++;
        clauses.push(`${field} ${op.toUpperCase()} $${paramCount}`);
        params.push(value);
      } else if (op === "!=") {
        if (value === null || value === undefined) {
          clauses.push(`${field} IS NOT NULL`);
        } else {
          paramCount++;
          clauses.push(`(${field} IS NULL OR ${field} != $${paramCount})`);
          params.push(value);
        }
      } else if (op === "=" && (value === null || value === undefined)) {
        clauses.push(`${field} IS NULL`);
      } else {
        paramCount++;
        clauses.push(`${field} ${op} $${paramCount}`);
        params.push(value);
      }
    }

    return { clauses, params, nextParam: paramCount };
  }

  // Get actions bound to a model (optionally filtered by view type)
  router.get("/api/actions/:model", async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const { viewType } = req.query;
      const ActionModel = getModelFromRegistry("actions");
      if (!ActionModel) {
        return res.json({ success: true, data: [] });
      }

      // Normalize model name to PascalCase for matching
      const normalizedModel = model.charAt(0).toUpperCase() + model.slice(1);

      const actions = await ActionModel.findAll({
        where: { bindingModel: normalizedModel, isActive: true },
        orderBy: { sequence: "asc" },
      });

      // Filter by view type if specified
      let filtered = actions as any[];
      if (viewType) {
        filtered = filtered.filter((a: any) => {
          if (!a.bindingViewTypes || a.bindingViewTypes.length === 0)
            return true;
          return a.bindingViewTypes.includes(String(viewType));
        });
      }

      res.json({ success: true, data: filtered });
    } catch (error) {
      logger.error("Failed to fetch actions:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to fetch actions" });
    }
  });

  // Model data API - supports search, domain filters, pagination, sorting
  router.get("/api/data/:model", async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const {
        page = 1,
        limit = 20,
        sort,
        filter,
        search,
        domain,
        search_fields,
      } = req.query;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        logger.error(
          `Model ${model} not found in registry. Available models:`,
          Array.from(models.keys()),
        );
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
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
            where,
          }),
          ModelClass.count(where),
        ]);

        const totalPages = Math.ceil(total / limitNum);
        return res.json({
          success: true,
          data,
          meta: {
            total,
            page: pageNum,
            limit: limitNum,
            pages: totalPages,
            hasNext: pageNum < totalPages,
            hasPrevious: pageNum > 1,
          },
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
          searchableFields = String(search_fields)
            .split(",")
            .map((f) => f.trim());
        } else if (ModelClass.schema) {
          const TEXT_TYPES = [
            "string",
            "text",
            "char",
            "varchar",
            "email",
            "phone",
            "url",
            "slug",
          ];
          for (const [fieldName, fieldDef] of Object.entries(
            ModelClass.schema,
          ) as [string, any][]) {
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
          whereParts.push(`(${searchClauses.join(" OR ")})`);
        }
      }

      // Domain filters
      if (hasDomain) {
        try {
          const domainArr = JSON.parse(String(domain));
          if (Array.isArray(domainArr)) {
            const { clauses, nextParam } = buildDomainClauses(
              domainArr,
              extraParams,
              paramCounter,
            );
            paramCounter = nextParam;
            whereParts.push(...clauses);
          }
        } catch (e) {
          logger.warn("Invalid domain filter format:", domain);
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
          logger.warn("Invalid filter format:", filter);
        }
      }

      // Build final SQL manually for search queries
      let sql = `SELECT * FROM ${tableName}`;
      let countSql = `SELECT COUNT(*) as count FROM ${tableName}`;

      // Add soft delete baseline (same as BaseModel does)
      const baseClauses: string[] = [];
      if (ModelClass.options?.softDelete !== false) {
        baseClauses.push("deleted_at IS NULL");
      }

      const allClauses = [...baseClauses, ...whereParts];
      const allParams = [...extraParams];

      if (allClauses.length > 0) {
        const whereStr = ` WHERE ${allClauses.join(" AND ")}`;
        sql += whereStr;
        countSql += whereStr;
      }

      // Sorting
      if (sort) {
        try {
          const sortObj = JSON.parse(sort as string);
          const orderClauses = Object.entries(sortObj).map(
            ([field, dir]) =>
              `${field} ${String(dir).toUpperCase() === "DESC" ? "DESC" : "ASC"}`,
          );
          if (orderClauses.length > 0) {
            sql += ` ORDER BY ${orderClauses.join(", ")}`;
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
      const countResult = await db.getOne<{ count: string }>(
        countSql,
        countParams,
      );
      const total = parseInt(countResult?.count || "0", 10);

      const totalPages = Math.ceil(total / limitNum);

      res.json({
        success: true,
        data,
        meta: {
          total,
          page: pageNum,
          limit: limitNum,
          pages: totalPages,
          hasNext: pageNum < totalPages,
          hasPrevious: pageNum > 1,
        },
      });
    } catch (error) {
      logger.error("Failed to fetch data:", error);
      res.status(500).json({
        success: false,
        error: "Failed to fetch data",
      });
    }
  });

  router.get("/api/data/:model/:id", async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;

      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
        });
      }

      const record = await ModelClass.findById(id);

      if (!record) {
        return res.status(404).json({
          success: false,
          error: "Record not found",
        });
      }

      // Expand FK fields: replace raw UUIDs with { id, name } for many2one display
      const schema = ModelClass.schema || {};
      const allModels = ModelRegistry.getAllModels();
      for (const [field, def] of Object.entries(schema) as [string, any][]) {
        if (!def.reference?.table || field === "id") continue;
        const val = (record as any)[field];
        if (!val || typeof val !== "string" || val.length <= 8) continue;
        const RelatedModel = allModels.get(def.reference.table);
        if (!RelatedModel) continue;
        const relSchema = (RelatedModel as any).schema || {};
        const displayField = relSchema.name
          ? "name"
          : relSchema.code
            ? "code"
            : null;
        if (!displayField) continue;
        try {
          const related = await RelatedModel.findById(val);
          if (related) {
            (record as any)[field] = {
              id: val,
              name: (related as any)[displayField],
            };
          }
        } catch {}
      }

      res.json({
        success: true,
        data: record,
      });
    } catch (error) {
      logger.error("Failed to fetch record:", error);
      res.status(500).json({
        success: false,
        error: "Failed to fetch record",
      });
    }
  });

  // POST /api/data/:model/search — Server-side advanced search
  router.post(
    "/api/data/:model/search",
    async (req: Request, res: Response) => {
      try {
        const { model } = req.params;
        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, model);

        if (!ModelClass) {
          return res
            .status(404)
            .json({ success: false, error: `Model ${model} not found` });
        }

        const result = await handleSearch(ModelClass, req, {
          prefix: "/api/data",
          enableAuth: false,
          enableValidation: false,
          enablePagination: true,
          enableSorting: true,
          enableFiltering: true,
          defaultLimit: 20,
        });

        res.json(result);
      } catch (error) {
        logger.error("Search failed:", error);
        res.status(500).json({
          success: false,
          error: error instanceof Error ? error.message : "Search failed",
        });
      }
    },
  );

  /**
   * Parse PostgreSQL / validation errors into user-friendly messages.
   * Returns { status, message, field? } for the API response.
   */
  function parseDbError(error: any): {
    status: number;
    message: string;
    field?: string;
  } {
    const msg = error?.message || "";
    const code = error?.code; // PG error code

    // NOT NULL violation: "null value in column "purchasedate" ... violates not-null constraint"
    if (code === "23502" || msg.includes("violates not-null constraint")) {
      const colMatch = msg.match(/column\s+"(\w+)"/);
      const field = colMatch?.[1] || undefined;
      return {
        status: 400,
        message: field
          ? `Field "${field}" is required`
          : "A required field is missing",
        field,
      };
    }

    // UNIQUE violation: "duplicate key value violates unique constraint"
    if (code === "23505" || msg.includes("violates unique constraint")) {
      const detailMatch = (error?.detail || "").match(
        /Key \((.+?)\)=\((.+?)\)/,
      );
      const field = detailMatch?.[1] || undefined;
      const value = detailMatch?.[2] || undefined;
      return {
        status: 409,
        message: field
          ? `A record with this ${field} already exists${value ? ` (${value})` : ""}`
          : "A record with these values already exists",
        field,
      };
    }

    // FK violation: "insert or update on table ... violates foreign key constraint"
    if (code === "23503" || msg.includes("violates foreign key constraint")) {
      const detailMatch = (error?.detail || "").match(
        /Key \((.+?)\)=\((.+?)\)/,
      );
      const field = detailMatch?.[1] || undefined;
      return {
        status: 400,
        message: field
          ? `Invalid reference for field "${field}" — the related record does not exist`
          : "Invalid reference — the related record does not exist",
        field,
      };
    }

    // CHECK constraint violation
    if (code === "23514" || msg.includes("violates check constraint")) {
      return {
        status: 400,
        message: "Value does not satisfy validation rules",
      };
    }

    // Data type / value errors
    if (code === "22P02" || msg.includes("invalid input syntax")) {
      const typeMatch = msg.match(/invalid input syntax for (?:type )?(\w+)/);
      return {
        status: 400,
        message: typeMatch
          ? `Invalid value — expected ${typeMatch[1]}`
          : "Invalid value format",
      };
    }

    // Fallback
    return { status: 500, message: msg || "An unexpected error occurred" };
  }

  router.post("/api/data/:model", async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const data = req.body;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        logger.error(
          `Model ${model} not found in registry. Available models:`,
          Array.from(models.keys()),
        );
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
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
        data: result,
      });
    } catch (error: any) {
      logger.error("Failed to create data:", error);
      const parsed = parseDbError(error);
      res.status(parsed.status).json({
        success: false,
        error: parsed.message,
        field: parsed.field,
      });
    }
  });

  router.put("/api/data/:model/:id", async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;
      const data = req.body;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
        });
      }

      const result = await ModelClass.update(id, data);

      res.json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error("Failed to update data:", error);
      const parsed = parseDbError(error);
      res.status(parsed.status).json({
        success: false,
        error: parsed.message,
        field: parsed.field,
      });
    }
  });

  // PATCH /api/data/:model/:id — partial update (same as PUT, for drag-and-drop etc.)
  router.patch("/api/data/:model/:id", async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;
      const data = req.body;

      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
        });
      }

      const result = await ModelClass.update(id, data);

      res.json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error("Failed to update data:", error);
      const parsed = parseDbError(error);
      res.status(parsed.status).json({
        success: false,
        error: parsed.message,
        field: parsed.field,
      });
    }
  });

  router.delete("/api/data/:model/:id", async (req: Request, res: Response) => {
    try {
      const { model, id } = req.params;

      // Get model from registry
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res.status(404).json({
          success: false,
          error: `Model ${model} not found`,
        });
      }

      await ModelClass.delete(id);

      res.json({
        success: true,
        message: "Record deleted successfully",
      });
    } catch (error) {
      logger.error("Failed to delete data:", error);
      res.status(500).json({
        success: false,
        error: "Failed to delete data",
      });
    }
  });

  // Toggle app status (activate / deactivate)
  router.patch(
    "/api/apps/:code/toggle",
    async (req: Request, res: Response) => {
      try {
        const { code } = req.params;
        const AppModel = getModelFromRegistry("apps");
        if (!AppModel) {
          return res
            .status(500)
            .json({ success: false, error: "App model not registered" });
        }
        const results = await AppModel.findAll({ where: { code }, limit: 1 });
        if (results.length === 0) {
          return res
            .status(404)
            .json({ success: false, error: "App not found" });
        }
        const app = results[0] as any;
        const newStatus = app.status === "active" ? "inactive" : "active";
        await AppModel.update(app.id, { status: newStatus });
        res.json({
          success: true,
          message: `App ${newStatus === "active" ? "activated" : "deactivated"} successfully`,
        });
      } catch (error) {
        logger.error("Failed to toggle app:", error);
        res.status(500).json({ success: false, error: "Failed to toggle app" });
      }
    },
  );

  // Addon management endpoints
  router.get("/api/addons", async (req: Request, res: Response) => {
    try {
      const addonLoader = AddonLoader.getInstance();
      const addons = addonLoader.getAllAddons().map((addon) => ({
        name: addon.manifest.name,
        version: addon.manifest.version,
        description: addon.manifest.description,
        author: addon.manifest.author,
        enabled: addon.enabled,
        models: Array.from(addon.models.keys()),
        views: Array.from(addon.views.keys()),
        routes: Array.from(addon.routes.keys()),
      }));

      res.json({
        success: true,
        data: addons,
      });
    } catch (error) {
      logger.error("Failed to fetch addons:", error);
      res.status(500).json({
        success: false,
        error: "Failed to fetch addons",
      });
    }
  });

  router.post(
    "/api/addons/:name/enable",
    async (req: Request, res: Response) => {
      try {
        const { name } = req.params;
        const addonLoader = AddonLoader.getInstance();
        await addonLoader.enableAddon(name);

        res.json({
          success: true,
          message: `Addon ${name} enabled successfully`,
        });
      } catch (error) {
        logger.error("Failed to enable addon:", error);
        res.status(500).json({
          success: false,
          error: "Failed to enable addon",
        });
      }
    },
  );

  router.post(
    "/api/addons/:name/disable",
    async (req: Request, res: Response) => {
      try {
        const { name } = req.params;
        const addonLoader = AddonLoader.getInstance();
        await addonLoader.disableAddon(name);

        res.json({
          success: true,
          message: `Addon ${name} disabled successfully`,
        });
      } catch (error) {
        logger.error("Failed to disable addon:", error);
        res.status(500).json({
          success: false,
          error: "Failed to disable addon",
        });
      }
    },
  );

  router.post("/api/addons/reload", async (req: Request, res: Response) => {
    try {
      const addonLoader = AddonLoader.getInstance();
      await addonLoader.loadAddons();

      res.json({
        success: true,
        message: "Addons reloaded successfully",
      });
    } catch (error) {
      logger.error("Failed to reload addons:", error);
      res.status(500).json({
        success: false,
        error: "Failed to reload addons",
      });
    }
  });

  // Module discovery endpoint
  router.get("/api/modules", async (req: Request, res: Response) => {
    try {
      const fs = await import("fs");
      const path = await import("path");

      const modules: any[] = [];
      // The server runs from /modules/web — go up to the project root
      const projectRoot = process.cwd().endsWith("/modules/web")
        ? path.resolve(process.cwd(), "../..")
        : process.cwd();
      const modulesPath = path.join(projectRoot, "modules");
      const addonsPath = path.join(projectRoot, "addons");

      logger.info(`Module discovery paths:`, {
        projectRoot,
        modulesPath,
        addonsPath,
        modulesExists: fs.existsSync(modulesPath),
        addonsExists: fs.existsSync(addonsPath),
      });

      // Helper function to discover modules from a directory
      const discoverModules = async (
        basePath: string,
        sourceType: "core" | "addon",
      ) => {
        if (!fs.existsSync(basePath)) return;

        const items = fs.readdirSync(basePath);

        for (const item of items) {
          const itemPath = path.join(basePath, item);
          const stat = fs.lstatSync(itemPath);

          if (stat.isDirectory()) {
            try {
              // Look for package.json to get module metadata
              const packageJsonPath = path.join(itemPath, "package.json");
              const manifestPath = path.join(itemPath, "manifest.json");

              let moduleInfo: any = {
                id: item,
                name: item.charAt(0).toUpperCase() + item.slice(1),
                version: "1.0.0",
                description: `${item.charAt(0).toUpperCase() + item.slice(1)} module`,
                status: "installed",
                enabled: true,
                category: sourceType === "core" ? "System" : "Business",
                author: "Buildlish",
                dependencies: [],
                models: [],
                fields: {},
                views: [],
                size: "0 MB",
                lastUpdated: new Date().toISOString().split("T")[0],
              };

              // Read package.json if it exists
              if (fs.existsSync(packageJsonPath)) {
                const packageJson = JSON.parse(
                  fs.readFileSync(packageJsonPath, "utf8"),
                );
                moduleInfo.name =
                  packageJson.name?.replace("@buildlish/module-", "") ||
                  moduleInfo.name;
                moduleInfo.version = packageJson.version || moduleInfo.version;
                moduleInfo.description =
                  packageJson.description || moduleInfo.description;
                moduleInfo.author = packageJson.author || moduleInfo.author;
                moduleInfo.dependencies = packageJson.dependencies
                  ? Object.keys(packageJson.dependencies)
                  : [];
              }

              // Read manifest.json if it exists
              if (fs.existsSync(manifestPath)) {
                const manifest = JSON.parse(
                  fs.readFileSync(manifestPath, "utf8"),
                );
                moduleInfo = { ...moduleInfo, ...manifest };
              }

              // Look for models directory to discover models
              const modelsPath = path.join(itemPath, "src/models");
              if (fs.existsSync(modelsPath)) {
                const modelFiles = fs
                  .readdirSync(modelsPath)
                  .filter(
                    (file) => file.endsWith(".ts") || file.endsWith(".js"),
                  );
                moduleInfo.models = modelFiles.map((file) =>
                  file.replace(/\.(ts|js)$/, ""),
                );
              }

              // Look for views directory to discover views
              const viewsPath = path.join(itemPath, "views");
              if (fs.existsSync(viewsPath)) {
                const viewFiles = fs
                  .readdirSync(viewsPath, { recursive: true })
                  .filter(
                    (file: any) =>
                      (file.endsWith(".ts") || file.endsWith(".js")) &&
                      !file.includes("node_modules"),
                  );
                moduleInfo.views = viewFiles.map((file: any) =>
                  file.replace(/\.(ts|js)$/, ""),
                );
              }

              // Calculate directory size (approximation)
              try {
                const sizeInBytes = await getDirectorySize(itemPath);
                moduleInfo.size = `${(sizeInBytes / (1024 * 1024)).toFixed(1)} MB`;
              } catch {
                moduleInfo.size = "0 MB";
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
            if (item === "node_modules" || item === ".git") continue; // Skip heavy directories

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
      await discoverModules(modulesPath, "core");
      await discoverModules(addonsPath, "addon");

      res.json({
        success: true,
        modules,
      });
    } catch (error) {
      logger.error("Failed to discover modules:", error);
      res.status(500).json({
        success: false,
        error: "Failed to discover modules",
      });
    }
  });

  // ── Notification API routes ──
  router.get("/api/notifications/me", async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({ success: false, error: "Unauthorized" });
      }
      const decoded = await AuthService.verifyToken(authHeader.substring(7));
      const limit = Math.min(Number(req.query.limit) || 30, 100);
      const offset = Number(req.query.offset) || 0;

      const NotifModel = getModelFromRegistry("notifications");
      if (!NotifModel) {
        return res.json({ success: true, data: [] });
      }

      const data = await NotifModel.findAll({
        where: { user_id: decoded.userId },
        orderBy: { created_at: "desc" },
        limit,
        offset,
      });

      res.json({ success: true, data });
    } catch (error) {
      logger.error("Failed to fetch notifications:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to fetch notifications" });
    }
  });

  router.get(
    "/api/notifications/me/count",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));

        const NotifModel = getModelFromRegistry("notifications");
        if (!NotifModel) {
          return res.json({ success: true, count: 0 });
        }

        // Notification has multiTenant: true, so count() prepends
        // `tenant_id = $1` and reads from TenantContext. Without this
        // wrapper the parameter is undefined and pg rejects it → 500
        // with an empty body (Express default-error path).
        const count = await TenantContext.run(
          {
            tenantId: decoded.tenantId,
            userId: decoded.userId,
            permissions: decoded.permissions,
            groups: decoded.groups,
            companyId: decoded.companyId,
          },
          () =>
            NotifModel.count({
              user_id: decoded.userId,
              is_read: false,
            }),
        );
        res.json({ success: true, count });
      } catch (error: any) {
        if (
          error.message?.includes("Session not found") ||
          error.message?.includes("expired") ||
          error.message?.includes("Invalid token")
        ) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        logger.error("Failed to fetch unread count:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to fetch unread count" });
      }
    },
  );

  router.post(
    "/api/notifications/:id/read",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));
        const { id } = req.params;

        const NotifModel = getModelFromRegistry("notifications");
        if (!NotifModel) {
          return res
            .status(404)
            .json({ success: false, error: "Notification model not found" });
        }

        const record = await NotifModel.findById(id);
        if (!record || (record as any).user_id !== decoded.userId) {
          return res
            .status(404)
            .json({ success: false, error: "Notification not found" });
        }

        await NotifModel.update(id, {
          is_read: true,
          read_at: new Date().toISOString(),
        });
        res.json({ success: true });
      } catch (error) {
        logger.error("Failed to mark notification read:", error);
        res.status(500).json({ success: false, error: "Failed to mark read" });
      }
    },
  );

  router.post(
    "/api/notifications/read-all",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));

        const sql = `UPDATE notifications SET is_read = true, read_at = NOW() WHERE user_id = $1 AND is_read = false`;
        await db.execute(sql, [decoded.userId]);
        res.json({ success: true });
      } catch (error) {
        logger.error("Failed to mark all read:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to mark all read" });
      }
    },
  );

  // ── Follower API routes ──
  router.get(
    "/api/followers/:model/:recordId",
    async (req: Request, res: Response) => {
      try {
        const { model: modelParam, recordId } = req.params;
        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, modelParam);
        const tableName = ModelClass
          ? ModelClass.getTableName()
          : modelParam.toLowerCase();

        const FollowerModel = getModelFromRegistry("mail_followers");
        if (!FollowerModel) {
          return res.json({ success: true, data: [] });
        }

        const sql = `
        SELECT mf.*, u.username, u.displayname
        FROM mail_followers mf
        LEFT JOIN users u ON u.id = mf.user_id
        WHERE mf.model = $1 AND mf.record_id = $2
      `;
        const followers = await db.getMany(sql, [tableName, recordId]);
        res.json({ success: true, data: followers });
      } catch (error) {
        logger.error("Failed to fetch followers:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to fetch followers" });
      }
    },
  );

  router.post(
    "/api/followers/:model/:recordId",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));
        const { model: modelParam, recordId } = req.params;
        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, modelParam);
        const tableName = ModelClass
          ? ModelClass.getTableName()
          : modelParam.toLowerCase();

        const FollowerModel = getModelFromRegistry("mail_followers");
        if (!FollowerModel) {
          return res
            .status(500)
            .json({ success: false, error: "Follower model not registered" });
        }

        // Check if already following
        const existing = await FollowerModel.findAll({
          where: {
            model: tableName,
            record_id: recordId,
            user_id: decoded.userId,
          },
          limit: 1,
        });
        if ((existing as any[]).length > 0) {
          return res.json({ success: true, message: "Already following" });
        }

        await FollowerModel.create({
          model: tableName,
          record_id: recordId,
          user_id: decoded.userId,
        });
        res.json({ success: true, message: "Now following" });
      } catch (error) {
        logger.error("Failed to follow:", error);
        res.status(500).json({ success: false, error: "Failed to follow" });
      }
    },
  );

  router.delete(
    "/api/followers/:model/:recordId",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));
        const { model: modelParam, recordId } = req.params;
        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, modelParam);
        const tableName = ModelClass
          ? ModelClass.getTableName()
          : modelParam.toLowerCase();

        const sql = `DELETE FROM mail_followers WHERE model = $1 AND record_id = $2 AND user_id = $3`;
        await db.execute(sql, [tableName, recordId, decoded.userId]);
        res.json({ success: true, message: "Unfollowed" });
      } catch (error) {
        logger.error("Failed to unfollow:", error);
        res.status(500).json({ success: false, error: "Failed to unfollow" });
      }
    },
  );

  // ── Channel message API routes ──
  router.get(
    "/api/channels/:channelId/messages",
    async (req: Request, res: Response) => {
      try {
        const { channelId } = req.params;
        const limit = Math.min(Number(req.query.limit) || 50, 200);
        const offset = Number(req.query.offset) || 0;

        const sql = `
        SELECT mm.*, u.username as author_name, u.displayname as author_display_name
        FROM mail_messages mm
        LEFT JOIN users u ON u.id = mm.author_id
        WHERE mm.channel_id = $1 AND mm.deleted_at IS NULL
        ORDER BY mm.created_at ASC
        LIMIT $2 OFFSET $3
      `;
        const messages = await db.getMany(sql, [channelId, limit, offset]);
        res.json({ success: true, data: messages });
      } catch (error) {
        logger.error("Failed to fetch channel messages:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to fetch messages" });
      }
    },
  );

  router.post(
    "/api/channels/:channelId/messages",
    async (req: Request, res: Response) => {
      try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith("Bearer ")) {
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        }
        const decoded = await AuthService.verifyToken(authHeader.substring(7));
        const { channelId } = req.params;
        const { body, subject } = req.body;

        if (!body?.trim()) {
          return res
            .status(400)
            .json({ success: false, error: "Message body is required" });
        }

        const MsgModel = getModelFromRegistry("mail_messages");
        if (!MsgModel) {
          return res.status(500).json({
            success: false,
            error: "MailMessage model not registered",
          });
        }

        const message = await MsgModel.create({
          subject: subject || null,
          body: body.trim(),
          message_type: "internal",
          author_id: decoded.userId,
          channel_id: channelId,
          status: "sent",
        });

        res.json({ success: true, data: message });
      } catch (error) {
        logger.error("Failed to post channel message:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to post message" });
      }
    },
  );

  // ── Chatter API: Fetch timeline for a record ──
  router.get(
    "/api/chatter/:model/:recordId",
    async (req: Request, res: Response) => {
      try {
        const { model: modelParam, recordId } = req.params;
        const limit = Math.min(Number(req.query.limit) || 50, 200);

        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, modelParam);
        const tableName = ModelClass
          ? ModelClass.getTableName()
          : modelParam.toLowerCase();

        // 1. Fetch audit logs for this record
        let auditLogs: any[] = [];
        try {
          const auditSql = `
          SELECT al.*, u.username as author_name, u.displayname as author_display_name
          FROM audit_logs al
          LEFT JOIN users u ON u.id = al.user_id
          WHERE al.entity_type = $1 AND al.entity_id = $2
          ORDER BY al.created_at DESC
          LIMIT $3
        `;
          auditLogs = await db.getMany(auditSql, [tableName, recordId, limit]);
        } catch {
          // audit_logs table may not exist if ENABLE_AUDIT_LOG is false
        }

        // 2. Fetch log messages for this record
        let messages: any[] = [];
        try {
          const msgSql = `
          SELECT lm.*, u.username as author_name, u.displayname as author_display_name
          FROM log_messages lm
          LEFT JOIN users u ON u.id = lm.author_id
          WHERE lm.model = $1 AND lm.record_id = $2 AND lm.deleted_at IS NULL
          ORDER BY lm.created_at DESC
          LIMIT $3
        `;
          messages = await db.getMany(msgSql, [tableName, recordId, limit]);
        } catch {
          // log_messages table may not exist yet
        }

        // Helper to safely parse JSON strings
        function tryParseJSON(val: any): any {
          if (typeof val === "string") {
            try {
              return JSON.parse(val);
            } catch {
              return val;
            }
          }
          return val;
        }

        // 3. Resolve many2one UUID values to display names
        // Build a map of fieldName → reference table for FK fields in the model schema
        const schema = ModelClass?.schema || {};
        const refFields: Record<string, string> = {}; // fieldName → tableName
        for (const [fieldName, def] of Object.entries(schema) as [
          string,
          any,
        ][]) {
          if (def?.reference?.table) {
            refFields[fieldName] = def.reference.table;
          }
        }

        // Collect all UUIDs per reference table that appear in audit old/new values
        const uuidsByTable: Record<string, Set<string>> = {};
        const UUID_RE =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
        for (const log of auditLogs) {
          const oldObj =
            typeof log.old_value === "string"
              ? tryParseJSON(log.old_value)
              : log.old_value;
          const newObj =
            typeof log.new_value === "string"
              ? tryParseJSON(log.new_value)
              : log.new_value;
          for (const [field, table] of Object.entries(refFields)) {
            const lcField = field.toLowerCase();
            for (const obj of [oldObj, newObj]) {
              if (!obj || typeof obj !== "object") continue;
              const val = obj[field] || obj[lcField];
              if (val && typeof val === "string" && UUID_RE.test(val)) {
                if (!uuidsByTable[table]) uuidsByTable[table] = new Set();
                uuidsByTable[table].add(val);
              }
            }
          }
        }

        // Batch-fetch display names for all referenced UUIDs
        const displayNameMap: Record<string, string> = {}; // uuid → display name
        for (const [table, ids] of Object.entries(uuidsByTable)) {
          if (ids.size === 0) continue;
          try {
            const RelModel = models.get(table);
            if (RelModel) {
              const records = await RelModel.findAll({
                where: { id: [...ids] },
                limit: ids.size,
              });
              for (const rec of records as any[]) {
                displayNameMap[rec.id] =
                  rec.displayName ||
                  rec.name ||
                  rec.title ||
                  rec.code ||
                  rec.id;
              }
            }
          } catch {
            /* skip */
          }
        }

        // Replace UUIDs with display names in old_value / new_value objects
        function resolveValues(obj: any): any {
          if (!obj || typeof obj !== "object") return obj;
          const resolved: any = { ...obj };
          for (const [field] of Object.entries(refFields)) {
            const lcField = field.toLowerCase();
            const key =
              field in resolved ? field : lcField in resolved ? lcField : null;
            if (key && resolved[key] && displayNameMap[resolved[key]]) {
              resolved[key] = displayNameMap[resolved[key]];
            }
          }
          return resolved;
        }

        // 4. Merge and sort by date (newest first)
        const timeline = [
          ...auditLogs.map((log: any) => {
            const oldVal =
              typeof log.old_value === "string"
                ? tryParseJSON(log.old_value)
                : log.old_value;
            const newVal =
              typeof log.new_value === "string"
                ? tryParseJSON(log.new_value)
                : log.new_value;
            return {
              id: log.id,
              type: "audit" as const,
              action: log.action,
              old_value: resolveValues(oldVal),
              new_value: resolveValues(newVal),
              author_name:
                log.author_display_name || log.author_name || "System",
              user_id: log.user_id,
              created_at: log.created_at,
            };
          }),
          ...messages.map((msg: any) => ({
            id: msg.id,
            type: "message" as const,
            message_type: msg.type,
            body: msg.body,
            author_name:
              msg.author_display_name || msg.author_name || "Unknown",
            user_id: msg.author_id,
            parent_id: msg.parent_id,
            created_at: msg.created_at,
          })),
        ].sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
        );

        res.json({ success: true, data: timeline });
      } catch (error) {
        logger.error("Failed to fetch chatter data:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to fetch chatter data" });
      }
    },
  );

  // ── Chatter API: Post a message/note ──
  router.post(
    "/api/chatter/:model/:recordId",
    async (req: Request, res: Response) => {
      try {
        const { model: modelParam, recordId } = req.params;
        const { body, type = "note", parent_id } = req.body;

        if (!body || !body.trim()) {
          return res
            .status(400)
            .json({ success: false, error: "Message body is required" });
        }

        const models = ModelRegistry.getAllModels();
        const ModelClass = resolveModel(models, modelParam);
        const tableName = ModelClass
          ? ModelClass.getTableName()
          : modelParam.toLowerCase();

        // Get user ID from auth token
        let authorId: string | null = null;
        const authHeader = req.headers.authorization;
        if (authHeader?.startsWith("Bearer ")) {
          try {
            const decoded = await AuthService.verifyToken(
              authHeader.substring(7),
            );
            authorId = decoded.userId;
          } catch {
            // Continue without author
          }
        }

        const LogMessageModel = models.get("log_messages");
        if (!LogMessageModel) {
          return res
            .status(500)
            .json({ success: false, error: "LogMessage model not registered" });
        }

        const message = await LogMessageModel.create({
          model: tableName,
          record_id: recordId,
          type,
          body: body.trim(),
          author_id: authorId,
          parent_id: parent_id || null,
        });

        // Notify followers via MailService (fire and forget)
        if (authorId) {
          try {
            const { MailService } = await import("@buildlish/module-mail");
            await MailService.postMessage({
              model: tableName,
              record_id: recordId,
              body: body.trim(),
              author_id: authorId,
            });
          } catch {
            // Mail module may not be available
          }
        }

        res.json({ success: true, data: message });
      } catch (error) {
        logger.error("Failed to post chatter message:", error);
        res
          .status(500)
          .json({ success: false, error: "Failed to post message" });
      }
    },
  );

  // ── Dev Mode: Model introspection API ──
  router.get("/api/dev/model/:model", async (req: Request, res: Response) => {
    try {
      const { model } = req.params;
      const models = ModelRegistry.getAllModels();
      const ModelClass = resolveModel(models, model);

      if (!ModelClass) {
        return res
          .status(404)
          .json({ success: false, error: `Model ${model} not found` });
      }

      const tableName = ModelClass.getTableName();
      const schema = ModelClass.schema || {};
      const options = ModelClass.options || {};

      // Build field info
      const fields: Record<string, any> = {};
      for (const [fieldName, def] of Object.entries(schema) as [
        string,
        any,
      ][]) {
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
        };
      }

      // Build API endpoints grouped by type
      const prefix = "/api/v1";
      const endpoint = `${prefix}/${tableName}`;

      const restEndpoints = [
        {
          method: "GET",
          path: endpoint,
          description: "List records (paginated)",
        },
        { method: "POST", path: endpoint, description: "Create record" },
        {
          method: "GET",
          path: `${endpoint}/:id`,
          description: "Get record by ID",
        },
        { method: "PUT", path: `${endpoint}/:id`, description: "Full update" },
        {
          method: "PATCH",
          path: `${endpoint}/:id`,
          description: "Partial update",
        },
        {
          method: "DELETE",
          path: `${endpoint}/:id`,
          description: "Delete record",
        },
        {
          method: "GET",
          path: `${endpoint}/count`,
          description: "Count records",
        },
        {
          method: "POST",
          path: `${endpoint}/bulk`,
          description: "Bulk operations",
        },
        {
          method: "GET",
          path: `${endpoint}/actions`,
          description: "List server actions",
        },
        {
          method: "POST",
          path: `${endpoint}/action/:method`,
          description: "Execute server action",
        },
        {
          method: "POST",
          path: `${endpoint}/onchange`,
          description: "Trigger onchange",
        },
        {
          method: "POST",
          path: `${endpoint}/report/execute`,
          description: "Execute report",
        },
        {
          method: "POST",
          path: `${endpoint}/report/export`,
          description: "Export report (PDF/Excel/CSV)",
        },
        {
          method: "POST",
          path: `${endpoint}/export`,
          description: "Simple list export",
        },
      ];

      const webEndpoints = [
        {
          method: "GET",
          path: `/api/data/${tableName}`,
          description: "List with search, domain, pagination",
        },
        {
          method: "GET",
          path: `/api/data/${tableName}/:id`,
          description: "Get by ID",
        },
        {
          method: "POST",
          path: `/api/data/${tableName}`,
          description: "Create record",
        },
        {
          method: "PUT",
          path: `/api/data/${tableName}/:id`,
          description: "Update record",
        },
        {
          method: "PATCH",
          path: `/api/data/${tableName}/:id`,
          description: "Partial update",
        },
        {
          method: "DELETE",
          path: `/api/data/${tableName}/:id`,
          description: "Delete record",
        },
      ];

      // Build GraphQL schema preview from fields
      const graphqlFieldLines: string[] = [];
      for (const [fieldName, def] of Object.entries(schema) as [
        string,
        any,
      ][]) {
        let gqlType = "String";
        switch (def.type) {
          case "integer":
          case "bigint":
          case "smallint":
          case "serial":
          case "bigserial":
          case "number":
            gqlType = "Int";
            break;
          case "decimal":
          case "numeric":
          case "real":
          case "float":
          case "double":
          case "money":
            gqlType = "Float";
            break;
          case "boolean":
            gqlType = "Boolean";
            break;
          case "uuid":
          case "relation":
            gqlType = "ID";
            break;
          case "json":
          case "jsonb":
            gqlType = "JSON";
            break;
          case "date":
            gqlType = "Date";
            break;
          case "datetime":
          case "timestamp":
          case "timestamptz":
            gqlType = "DateTime";
            break;
        }
        if (def.required) gqlType += "!";
        graphqlFieldLines.push(`  ${fieldName}: ${gqlType}`);
      }
      const graphqlSchema = `type ${ModelClass.name} {\n  id: ID!\n${graphqlFieldLines.join("\n")}\n}\n\ntype Query {\n  ${tableName}(id: ID!): ${ModelClass.name}\n  all${ModelClass.name}s(limit: Int, offset: Int, where: JSON): [${ModelClass.name}!]!\n  ${tableName}Count(where: JSON): Int!\n}\n\ntype Mutation {\n  create${ModelClass.name}(input: ${ModelClass.name}Input!): ${ModelClass.name}!\n  update${ModelClass.name}(id: ID!, input: ${ModelClass.name}Input!): ${ModelClass.name}\n  delete${ModelClass.name}(id: ID!): Boolean!\n}`;

      // Combine all into endpoints object keyed by API type
      const endpoints = restEndpoints;

      // SOAP info — per-model auto-generated CRUD service
      const className = ModelClass.name;
      const soap = {
        wsdlUrl: `/soap/${tableName}?wsdl`,
        endpoint: `/soap/${tableName}`,
        operations: [
          { name: `List${className}`, description: "List records (limit, offset)" },
          { name: `Get${className}`, description: "Get record by ID" },
          { name: `Create${className}`, description: "Create a new record" },
          { name: `Update${className}`, description: "Update record by ID" },
          { name: `Delete${className}`, description: "Delete record by ID" },
          { name: `Count${className}`, description: "Count total records" },
        ],
        sampleEnvelope: `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Count${className}/>
  </soap:Body>
</soap:Envelope>`,
      };

      // gRPC info — federation transport (generic Invoke, not per-model)
      const grpcEndpoint = getLocalGrpcEndpoint();
      const grpcLivePort = grpcEndpoint ? grpcEndpoint.split(":").pop() : undefined;
      const grpc = {
        service: "buildlish.Gateway",
        rpc: "Invoke",
        protoPath:
          "packages/core/src/service/grpc/proto/gateway.proto",
        defaultPort: grpcLivePort || process.env.GRPC_PORT || "50051",
        running: !!grpcEndpoint,
        operations: [
          { op: "findById", payload: '{ "id": "..." }' },
          { op: "findAll", payload: '{ "options": { "limit": 50 } }' },
          { op: "create", payload: '{ ...record }' },
          { op: "update", payload: '{ "id": "...", "data": {...} }' },
          { op: "delete", payload: '{ "id": "..." }' },
          { op: "count", payload: '{ "where": {...} }' },
          { op: "action", payload: '{ "method": "...", "ids": [...] }' },
        ],
        sampleCall: `// grpcurl example
grpcurl -d '{ "table": "${tableName}", "op": "findAll", "payload_json": "{\\"options\\":{\\"limit\\":5}}" }' \\
  -H "X-Tenant-Id: <tid>" localhost:${process.env.GRPC_PORT || "50051"} buildlish.Gateway/Invoke`,
      };

      // Webhook info — events this model emits + signature scheme
      const webhook = {
        eventBus: "events",
        modelEvents: [
          { event: `${tableName}:created`, description: "Emitted after a record is created" },
          { event: `${tableName}:updated`, description: "Emitted after a record is updated" },
          { event: `${tableName}:deleted`, description: "Emitted after a record is deleted" },
        ],
        signatureHeader: "X-Webhook-Signature",
        signatureFormat: "t=<unixSeconds>,v1=<hex hmac-sha256 of `${t}.${body}`>",
        manageUrl: "/api/v1/webhook_subscriptions",
        subscribeHint:
          'Create a WebhookSubscription with events: ["' +
          tableName +
          ':*"] or specific events above.',
      };

      // WebRTC info — server-side signaling for peer-to-peer media/data
      const webrtc = {
        namespace: "/webrtc",
        transport: "Socket.IO",
        clientEvents: [
          { name: "join", payload: "{ roomId, displayName?, metadata? }", direction: "client → server" },
          { name: "leave", payload: "{ roomId }", direction: "client → server" },
          { name: "signal", payload: "{ roomId, to, kind, payload }", direction: "client → server" },
        ],
        serverEvents: [
          { name: "peer-joined", payload: "{ roomId, peer }", direction: "server → client" },
          { name: "peer-left", payload: "{ roomId, peerId }", direction: "server → client" },
          { name: "signal", payload: "{ roomId, from, kind, payload }", direction: "server → client" },
        ],
        iceServersEnv: "WEBRTC_ICE_SERVERS",
        sampleClient: `import { io } from 'socket.io-client'

const socket = io('/webrtc', { auth: { token } })
socket.emit('join', { roomId: 'demo' }, ({ peers, iceServers, selfPeerId }) => {
  // For each peer create RTCPeerConnection and exchange SDP/ICE via 'signal'
})
socket.on('peer-joined', ({ peer }) => { /* offer */ })
socket.on('signal', ({ from, kind, payload }) => { /* answer / addIceCandidate */ })`,
      };

      // Workflow info
      const workflow = ModelClass.workflow
        ? {
            field: ModelClass.workflow.field,
            states: ModelClass.workflow.states,
            transitions: ModelClass.workflow.transitions?.map((t: any) => ({
              from: t.from,
              to: t.to,
              label: t.label,
              groups: t.groups,
            })),
          }
        : null;

      // Actions info
      const actions = ModelClass.actions || {};

      // Onchange info
      const onchange = ModelClass.onchange || {};

      // Model options
      const modelOptions = {
        tableName,
        timestamps: options.timestamps !== false,
        softDelete: options.softDelete !== false,
        multiTenant: options.multiTenant !== false,
        audit: options.audit !== false,
        acl: options.acl !== false,
        cache: options.cache !== false,
      };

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
          soap,
          grpc,
          webhook,
          webrtc,
          workflow,
          actions,
          onchange,
        },
      });
    } catch (error) {
      logger.error("Dev model introspection failed:", error);
      res
        .status(500)
        .json({ success: false, error: "Failed to introspect model" });
    }
  });

  // ── Dev Mode: GraphQL execution endpoint ──
  router.post("/api/dev/graphql", async (req: Request, res: Response) => {
    try {
      const { query, variables, operationName } = req.body;
      if (!query || typeof query !== "string") {
        return res
          .status(400)
          .json({ success: false, error: "Missing query string" });
      }
      const result = await executeGraphQL({ query, variables, operationName });
      res.json({ success: true, ...result });
    } catch (error: any) {
      logger.error("GraphQL execution failed:", error);
      res.status(500).json({
        success: false,
        errors: [{ message: error.message || "Execution failed" }],
      });
    }
  });

  // ── Dev Mode: GraphQL SDL schema ──
  router.get("/api/dev/graphql/schema", (_req: Request, res: Response) => {
    try {
      const sdl = getSchemaSDL();
      res.json({ success: true, schema: sdl });
    } catch (error: any) {
      logger.error("GraphQL schema generation failed:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ── Dev Mode: gRPC Invoke proxy ──
  // Browsers can't speak HTTP/2 + protobuf directly. This route forwards
  // through the buildlish gRPC client to the local Gateway service so the
  // API Testing panel can exercise the same opt-in transport that
  // federation uses across services.
  router.post("/api/dev/grpc/invoke", async (req: Request, res: Response) => {
    try {
      const { table, op, payload } = req.body as {
        table?: string;
        op?: string;
        payload?: any;
      };
      if (!table || !op) {
        return res
          .status(400)
          .json({ success: false, error: "table and op are required" });
      }
      const endpoint = getLocalGrpcEndpoint();
      if (!endpoint) {
        return res.status(503).json({
          success: false,
          error: "gRPC server is not running in this process — set GRPC_ENABLED=true or NODE_ENV=development and restart the gateway.",
        });
      }
      const client = getGrpcClient(endpoint);
      const tenant = TenantContext.getCurrentTenant?.();
      const context: Record<string, string> = {};
      if (tenant?.tenantId) context["x-tenant-id"] = tenant.tenantId;
      if (tenant?.userId) context["x-user-id"] = tenant.userId;
      // gRPC server enforces internal_secret if INTERNAL_SECRET is set.
      // The dev panel is loop-back to the same process, so we forward it.
      if (process.env.INTERNAL_SECRET) {
        context.internal_secret = process.env.INTERNAL_SECRET;
      }
      const reply: any = await new Promise((resolve, reject) => {
        client.Invoke(
          {
            table,
            op,
            payload_json: JSON.stringify(payload ?? {}),
            context,
            traceparent: (req.headers["traceparent"] as string) || "",
          },
          (err: any, response: any) => (err ? reject(err) : resolve(response)),
        );
      });
      let parsed: any = reply?.data_json;
      try {
        parsed = JSON.parse(reply?.data_json || "null");
      } catch {}
      res.json({
        success: !!reply?.success,
        status: reply?.status ?? (reply?.success ? 200 : 500),
        data: parsed,
        error: reply?.error || undefined,
      });
    } catch (error: any) {
      logger.error("gRPC invoke failed:", error);
      res
        .status(500)
        .json({ success: false, error: error?.message || "gRPC call failed (server may be off — set GRPC_PORT and start the gRPC server)" });
    }
  });

  // ── Dev Mode: Server error stream (SSE) ──
  // The frontend Error Debugger subscribes to this and surfaces every
  // logger.error() call (including caught DB errors, failed cron runs,
  // saga step failures, etc.) live in the floating panel. JWT is
  // passed as a query param because EventSource can't set headers.
  router.get("/api/dev/errors/stream", (req: Request, res: Response) => {
    // Dev-only — stack traces leak internals.
    if (process.env.NODE_ENV === "production" && process.env.DEV_ERROR_STREAM !== "true") {
      return res.status(404).end();
    }
    // Token check (EventSource can't send Authorization header — token comes via query).
    const token = (req.query.token as string) || "";
    if (!token) return res.status(401).end();
    try {
      const jwt = require("jsonwebtoken");
      jwt.verify(token, config.get("JWT_SECRET"));
    } catch {
      return res.status(401).end();
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(`: connected\n\n`);

    const send = (event: any) => {
      try {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      } catch {
        // Stream is dead — cleanup handled by close handler
      }
    };

    const unsubscribe = onServerError(send);
    const heartbeat = setInterval(() => {
      try { res.write(`: ping\n\n`); } catch {}
    }, 25_000);

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // ── Dev Mode: Webhook test publisher ──
  // Publishes an event on the in-process bus for the current tenant.
  // Matching WebhookSubscription rows fire signed HTTP POSTs and the
  // results land in webhook_deliveries.
  router.post("/api/dev/webhook/publish", async (req: Request, res: Response) => {
    try {
      const { event, data } = req.body as { event?: string; data?: any };
      if (!event || typeof event !== "string") {
        return res
          .status(400)
          .json({ success: false, error: "event name is required" });
      }
      const tenant = TenantContext.getCurrentTenant?.();
      await eventBus.publish(event, data ?? {}, {
        tenantId: tenant?.tenantId,
        userId: tenant?.userId,
      });
      res.json({
        success: true,
        published: { event, tenantId: tenant?.tenantId, at: new Date().toISOString() },
        hint: "Check webhook_deliveries for any subscription matches.",
      });
    } catch (error: any) {
      logger.error("Webhook publish failed:", error);
      res.status(500).json({ success: false, error: error?.message || "Publish failed" });
    }
  });

  // ── File Upload API ──────────────────────────────────────────────────────
  const multerUpload = require("multer")({
    storage: require("multer").memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024 },
  });
  const { storage } = require("@buildlish/core");

  // POST /api/upload — single file upload
  router.post(
    "/api/upload",
    multerUpload.single("file"),
    async (req: Request, res: Response) => {
      try {
        const token = req.headers.authorization?.replace("Bearer ", "");
        if (!token)
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        const user = await AuthService.verifyToken(token);
        if (!user)
          return res
            .status(401)
            .json({ success: false, error: "Invalid token" });

        const file = (req as any).file;
        if (!file)
          return res
            .status(400)
            .json({ success: false, error: "No file provided" });

        const folder = (req.body?.folder as string) || "uploads";
        const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = storage.generatePath(folder, safeName);
        const result = await storage.upload(file.buffer, storagePath, {
          mimetype: file.mimetype,
        });

        res.json({
          success: true,
          data: {
            url: storage.getUrl(storagePath),
            name: file.originalname,
            size: result.size,
            mimetype: file.mimetype,
          },
        });
      } catch (error: any) {
        logger.error("File upload failed:", error);
        res.status(500).json({ success: false, error: error.message });
      }
    },
  );

  // POST /api/upload/multi — multiple file upload
  router.post(
    "/api/upload/multi",
    multerUpload.array("files", 10),
    async (req: Request, res: Response) => {
      try {
        const token = req.headers.authorization?.replace("Bearer ", "");
        if (!token)
          return res
            .status(401)
            .json({ success: false, error: "Unauthorized" });
        const user = await AuthService.verifyToken(token);
        if (!user)
          return res
            .status(401)
            .json({ success: false, error: "Invalid token" });

        const files = (req as any).files as any[];
        if (!files?.length)
          return res
            .status(400)
            .json({ success: false, error: "No files provided" });

        const folder = (req.body?.folder as string) || "uploads";
        const results = await Promise.all(
          files.map(async (file: any) => {
            const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
            const storagePath = storage.generatePath(folder, safeName);
            const result = await storage.upload(file.buffer, storagePath, {
              mimetype: file.mimetype,
            });
            return {
              url: storage.getUrl(storagePath),
              name: file.originalname,
              size: result.size,
              mimetype: file.mimetype,
            };
          }),
        );

        res.json({ success: true, data: results });
      } catch (error: any) {
        logger.error("Multi file upload failed:", error);
        res.status(500).json({ success: false, error: error.message });
      }
    },
  );

  // DELETE /api/upload — delete a file
  router.delete("/api/upload", async (req: Request, res: Response) => {
    try {
      const token = req.headers.authorization?.replace("Bearer ", "");
      if (!token)
        return res.status(401).json({ success: false, error: "Unauthorized" });
      const user = await AuthService.verifyToken(token);
      if (!user)
        return res.status(401).json({ success: false, error: "Invalid token" });

      const filePath = req.body?.path as string;
      if (!filePath)
        return res
          .status(400)
          .json({ success: false, error: "No path provided" });

      // Strip /storage/ prefix to get relative path
      const relativePath = filePath.replace(/^\/storage\//, "");
      await storage.delete(relativePath);

      res.json({ success: true });
    } catch (error: any) {
      logger.error("File delete failed:", error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Mount router
  app.use(router);
  logger.info(`Web module router mounted — ${router.stack?.length || '?'} route handlers`);

  // Pre-warm the view cache so first requests don't get 404
  try {
    const views = await getAllViewsCached();
    logger.info(`View cache pre-warmed: ${views.length} views loaded`);
  } catch (e: any) {
    logger.warn(`View cache pre-warm failed (will retry on first request): ${e.message}`);
  }

  logger.info("Web module initialized successfully");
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
