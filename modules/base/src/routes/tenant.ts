import { Router, Request, Response, NextFunction } from "express";
import {
  TenantRegistry,
  TenantProvisioner,
  TenantPoolManager,
  config,
  logger,
  apiAuthenticate,
} from "@buildlish/core";

const router = Router();

// Authenticate + verify admin role
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  apiAuthenticate(req as any, res, () => {
    const user = (req as any).user;
    const permissions: string[] = user?.permissions || [];
    const roles: string[] = user?.roles || [];

    if (!roles.includes("admin") && !permissions.includes("*")) {
      return res.status(403).json({
        success: false,
        error: "Admin access required",
      });
    }
    next();
  });
}

// GET /api/v1/tenants - List all tenants
router.get("/", requireAdmin, async (req: Request, res: Response) => {
  try {
    const includeInactive = req.query.includeInactive === "true";
    const tenants = await TenantRegistry.list(includeInactive);

    res.json({
      success: true,
      data: tenants,
    });
  } catch (error: any) {
    logger.error("Failed to list tenants:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// GET /api/v1/tenants/health/pools - Get health of all tenant pools
// Must be before /:id routes to avoid being caught by the param route
router.get(
  "/health/pools",
  requireAdmin,
  async (_req: Request, res: Response) => {
    try {
      const health = await TenantPoolManager.healthCheck();
      const stats = TenantPoolManager.getStats();

      res.json({
        success: true,
        data: {
          health,
          stats,
        },
      });
    } catch (error: any) {
      logger.error("Failed to get pool health:", error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
);

// POST /api/v1/tenants - Provision new tenant
router.post("/", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { code, name } = req.body;

    if (!code || !name) {
      return res.status(400).json({
        success: false,
        error: "code and name are required",
      });
    }

    if (!/^[a-z0-9_]+$/.test(code)) {
      return res.status(400).json({
        success: false,
        error: "code must be lowercase alphanumeric with underscores only",
      });
    }

    // Check if strategy is database
    if (config.get("TENANT_STRATEGY") !== "database") {
      return res.status(400).json({
        success: false,
        error: "Tenant provisioning requires TENANT_STRATEGY=database",
      });
    }

    // Ensure system table exists
    await TenantRegistry.ensureSystemTable();

    // Provision the tenant
    const tenant = await TenantProvisioner.provision(code, name);

    // TODO: Run schema initialization and seeding
    // This would typically be done asynchronously
    // await TenantProvisioner.initializeSchema(...)

    logger.info(`Tenant provisioned: ${code}`);

    res.status(201).json({
      success: true,
      data: tenant,
      message: `Tenant "${code}" created successfully`,
    });
  } catch (error: any) {
    logger.error("Failed to provision tenant:", error);
    res.status(400).json({
      success: false,
      error: error.message,
    });
  }
});

// GET /api/v1/tenants/:id - Get tenant details
router.get("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const tenant = await TenantRegistry.resolveById(id);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        error: "Tenant not found",
      });
    }

    // Get pool health status
    const poolHealth = TenantPoolManager.hasPool(id)
      ? await TenantPoolManager.healthCheck().then((h) => h[id] ?? false)
      : false;

    res.json({
      success: true,
      data: {
        ...tenant,
        poolActive: poolHealth,
      },
    });
  } catch (error: any) {
    logger.error("Failed to get tenant:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// PATCH /api/v1/tenants/:id - Update tenant
router.patch("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, config: tenantConfig } = req.body;

    const updates: any = {};
    if (name) updates.name = name;
    if (tenantConfig) updates.config = tenantConfig;

    const tenant = await TenantRegistry.update(id, updates);

    if (!tenant) {
      return res.status(404).json({
        success: false,
        error: "Tenant not found",
      });
    }

    res.json({
      success: true,
      data: tenant,
    });
  } catch (error: any) {
    logger.error("Failed to update tenant:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

// POST /api/v1/tenants/:id/suspend - Suspend tenant
router.post(
  "/:id/suspend",
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await TenantRegistry.suspend(id);

      // Optionally close the pool to stop new connections
      await TenantPoolManager.removeTenant(id);

      res.json({
        success: true,
        message: "Tenant suspended successfully",
      });
    } catch (error: any) {
      logger.error("Failed to suspend tenant:", error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
);

// POST /api/v1/tenants/:id/activate - Reactivate tenant
router.post(
  "/:id/activate",
  requireAdmin,
  async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      await TenantRegistry.activate(id);

      res.json({
        success: true,
        message: "Tenant activated successfully",
      });
    } catch (error: any) {
      logger.error("Failed to activate tenant:", error);
      res.status(500).json({
        success: false,
        error: error.message,
      });
    }
  },
);

// DELETE /api/v1/tenants/:id - Deprovision tenant
router.delete("/:id", requireAdmin, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const dropDatabase = req.query.dropDatabase === "true";

    await TenantProvisioner.deprovision(id, dropDatabase);

    res.json({
      success: true,
      message: `Tenant deprovisioned${dropDatabase ? " and database dropped" : ""}`,
    });
  } catch (error: any) {
    logger.error("Failed to deprovision tenant:", error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

export default router;
