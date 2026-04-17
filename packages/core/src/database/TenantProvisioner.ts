import { TenantPoolManager } from "./TenantPoolManager";
import { TenantRegistry, TenantEntry } from "./TenantRegistry";
import { logger } from "../logger";

/**
 * TenantProvisioner — creates and destroys tenant databases.
 *
 * Provisioning flow:
 *   1. CREATE DATABASE buildlish_<code> on the PostgreSQL server
 *   2. Register the tenant in the system database (TenantRegistry)
 *   3. Add the pool to TenantPoolManager
 *   4. Run DDL (createAllTables) against the new database via TenantContext
 *   5. Seed base data (admin user, views, menus, etc.)
 *
 * DDL and seeding are executed via the normal module loading pipeline:
 * the caller should invoke ModuleLoader.seedAll() within a TenantContext
 * after provisioning.
 */
export class TenantProvisioner {
  private static dbPrefix = process.env.TENANT_DB_PREFIX || "buildlish_";

  /**
   * Provision a new tenant database.
   *
   * @param code  Subdomain code (e.g., "acme") — must be [a-z0-9_]
   * @param name  Display name (e.g., "Acme Corporation")
   * @param adminPassword  Password for the initial admin user (seeded later by module)
   * @returns The registered TenantEntry
   */
  static async provision(code: string, name: string): Promise<TenantEntry> {
    // Validate code
    if (!/^[a-z0-9_]+$/.test(code)) {
      throw new Error(
        `TenantProvisioner: invalid tenant code "${code}". Use lowercase alphanumeric + underscore only.`,
      );
    }

    // Check if already exists
    const existing = await TenantRegistry.resolveByCode(code);
    if (existing) {
      throw new Error(`TenantProvisioner: tenant "${code}" already exists.`);
    }

    const databaseName = `${this.dbPrefix}${code}`;

    // 1. Create the database using the system pool
    const systemPool = TenantPoolManager.getSystemPool();
    try {
      await systemPool.query(`CREATE DATABASE "${databaseName}"`);
      logger.info(`TenantProvisioner: database "${databaseName}" created`);
    } catch (err: any) {
      if (err.code === "42P04") {
        // Database already exists — continue
        logger.warn(
          `TenantProvisioner: database "${databaseName}" already exists, continuing`,
        );
      } else {
        throw err;
      }
    }

    // 2. Build connection URL for the new database
    //    Derive from the system database URL, replacing the database name
    const systemUrl = process.env.DATABASE_URL!;
    const tenantUrl = this.replaceDatabase(systemUrl, databaseName);

    // 3. Register in the system DB
    const tenant = await TenantRegistry.register(
      code,
      name,
      tenantUrl,
      databaseName,
    );

    // 4. Add pool to TenantPoolManager
    TenantPoolManager.addTenant(tenant.id, tenantUrl);

    logger.info(
      `TenantProvisioner: tenant "${code}" provisioned (id=${tenant.id}, db=${databaseName})`,
    );

    return tenant;
  }

  /**
   * Run DDL and seeding for a tenant.
   *
   * This should be called after provision() and should be wrapped in a
   * TenantContext so that DDLManager and module seeders use the correct pool.
   *
   * Example:
   *   const tenant = await TenantProvisioner.provision('acme', 'Acme Corp')
   *   await TenantContext.runAsync({ tenantId: tenant.id }, async () => {
   *     await TenantProvisioner.initializeSchema(ModelRegistry.getDDLQueue())
   *     await ModuleLoader.seedAll()
   *   })
   */
  static async initializeSchema(
    ddlQueue: Array<{ model: any; dependencies: string[] }>,
  ): Promise<void> {
    // Dynamically import to avoid circular dependencies
    // eslint-disable-next-line import/extensions
    const { DDLManager } = await import("../model/base/DDLManager.js");
    await DDLManager.createAllTables(ddlQueue);
    logger.info("TenantProvisioner: schema initialized for tenant");
  }

  /**
   * Deprovision a tenant — removes from registry, closes pool.
   * Does NOT drop the database by default (safety).
   *
   * @param tenantId  UUID of the tenant
   * @param dropDatabase  If true, DROP DATABASE (destructive!)
   */
  static async deprovision(
    tenantId: string,
    dropDatabase = false,
  ): Promise<void> {
    const tenant = await TenantRegistry.resolveById(tenantId);
    if (!tenant) {
      throw new Error(`TenantProvisioner: tenant "${tenantId}" not found`);
    }

    // 1. Close the pool
    await TenantPoolManager.removeTenant(tenantId);

    // 2. Mark as deleted in registry
    await TenantRegistry.remove(tenantId);

    // 3. Optionally drop the database
    if (dropDatabase && tenant.database_name) {
      const systemPool = TenantPoolManager.getSystemPool();
      try {
        // Force disconnect active connections first
        await systemPool.query(
          `
          SELECT pg_terminate_backend(pid)
          FROM pg_stat_activity
          WHERE datname = $1 AND pid <> pg_backend_pid()
        `,
          [tenant.database_name],
        );

        await systemPool.query(
          `DROP DATABASE IF EXISTS "${tenant.database_name}"`,
        );
        logger.info(
          `TenantProvisioner: database "${tenant.database_name}" dropped`,
        );
      } catch (err: any) {
        logger.error(
          `TenantProvisioner: failed to drop database "${tenant.database_name}": ${err.message}`,
        );
        throw err;
      }
    }

    logger.info(
      `TenantProvisioner: tenant "${tenant.code}" deprovisioned (dropDB=${dropDatabase})`,
    );
  }

  /**
   * Replace the database name in a PostgreSQL connection URL.
   * e.g., postgres://user:pass@host:5432/system_db → postgres://user:pass@host:5432/buildlish_acme
   */
  private static replaceDatabase(url: string, newDbName: string): string {
    try {
      const parsed = new URL(url);
      parsed.pathname = `/${newDbName}`;
      return parsed
        .toString()
        .replace("http://", "postgres://")
        .replace("https://", "postgres://");
    } catch {
      // Fallback: regex replace for postgres:// URLs
      return url.replace(/\/[^/?]+(\?|$)/, `/${newDbName}$1`);
    }
  }
}
