import { Request, Response, NextFunction } from "express";
import { config } from "../../config";
import { TenantRegistry } from "../../database/TenantRegistry";
import { TenantPoolManager } from "../../database/TenantPoolManager";

/**
 * Tenant resolver middleware - extracts tenant from subdomain and resolves DB pool.
 *
 * For TENANT_STRATEGY=database:
 *   - Extracts subdomain from hostname (e.g., "tenant1.myerp.com" → "tenant1")
 *   - Looks up tenant in registry
 *   - Adds tenant pool to TenantPoolManager
 *   - Sets req.tenantId for downstream middleware
 *
 * For TENANT_STRATEGY=row:
 *   - Skips entirely (passes through to next)
 */
export function tenantResolverMiddleware() {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Skip if not using database strategy
    if (config.get("TENANT_STRATEGY") !== "database") {
      return next();
    }

    // Skip for bare requests (no host, direct IP, plain localhost)
    const host = req.hostname;
    if (!host || /^[\d.]+$/.test(host) || host === "localhost") {
      return next();
    }

    // Extract subdomain
    // Supports: tenant1.myerp.com, tenant1.localhost (for dev)
    const parts = host.split(".");
    if (parts.length < 2 || !parts[0]) {
      return next();
    }

    const code = parts[0].toLowerCase();

    // Skip common non-tenant subdomains
    const ignoredSubdomains = [
      "www",
      "api",
      "admin",
      "app",
      "dev",
      "staging",
      "prod",
    ];
    if (ignoredSubdomains.includes(code)) {
      return next();
    }

    try {
      const tenant = await TenantRegistry.resolveByCode(code);

      if (!tenant) {
        return res.status(404).json({
          error: "Tenant not found",
          message: `No tenant found for "${code}"`,
        });
      }

      if (tenant.status !== "active") {
        return res.status(403).json({
          error: "Tenant suspended",
          message: `Tenant "${code}" is ${tenant.status}`,
        });
      }

      // Ensure pool exists for this tenant
      if (!TenantPoolManager.hasPool(tenant.id)) {
        TenantPoolManager.addTenant(tenant.id, tenant.database_url);
      }

      // Store tenant info on request for downstream middleware
      (req as any).tenantId = tenant.id;
      (req as any).tenantCode = tenant.code;
      (req as any).tenantName = tenant.name;

      next();
    } catch (error) {
      console.error("Tenant resolver error:", error);
      return res.status(500).json({
        error: "Internal server error",
        message: "Failed to resolve tenant",
      });
    }
  };
}

/**
 * Middleware to enforce tenant context in database strategy.
 * Should be used after tenantResolver to ensure tenant is set.
 */
export function requireTenantMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (config.get("TENANT_STRATEGY") !== "database") {
      return next();
    }

    const tenantId = (req as any).tenantId;
    if (!tenantId) {
      return res.status(400).json({
        error: "Tenant required",
        message: "This endpoint requires a valid tenant subdomain",
      });
    }

    next();
  };
}
