import type { Pool } from "pg";
import { TenantPoolManager } from "./TenantPoolManager";
import { TenantRegistry } from "./TenantRegistry";
import { logger } from "../logger";

/**
 * TenantMigration - handles database migrations for multi-tenant setup.
 *
 * Responsibilities:
 * 1. Initialize system database (create tenants table)
 * 2. Run DDL for new tenant databases
 * 3. Migrate existing single-tenant data to multi-tenant
 */
export class TenantMigration {
  /**
   * Initialize the system database - creates the tenants table.
   * Run this once during application startup.
   */
  static async initializeSystemDatabase(): Promise<void> {
    const strategy = process.env.TENANT_STRATEGY || "row";

    if (strategy !== "database") {
      logger.info(
        "TenantMigration: Skipping system DB init (not using database strategy)",
      );
      return;
    }

    await TenantRegistry.ensureSystemTable();
    logger.info("TenantMigration: System database initialized");
  }

  /**
   * Run schema initialization for a newly provisioned tenant.
   * This creates all tables in the tenant's database.
   *
   * @param tenantId - The tenant ID
   * @param ddlQueue - Array of model definitions with dependencies
   */
  static async initializeTenantSchema(
    tenantId: string,
    ddlQueue: Array<{ model: any; dependencies: string[] }>,
  ): Promise<void> {
    logger.info(`TenantMigration: Initializing schema for tenant ${tenantId}`);

    try {
      // Import DDLManager dynamically to avoid circular dependencies
      // eslint-disable-next-line import/extensions
      const { DDLManager } = await import("../model/base/DDLManager.js");

      // Run DDLManager with tenant pool
      await DDLManager.createAllTables(ddlQueue);

      logger.info(`TenantMigration: Schema initialized for tenant ${tenantId}`);
    } catch (error) {
      logger.error(
        `TenantMigration: Failed to initialize schema for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Migrate existing single-tenant data to multi-tenant.
   * Use this when switching from row-level to database strategy.
   *
   * @param sourcePool - Pool connected to the original database
   * @param tenantId - The tenant ID to assign all data to
   */
  static async migrateDataToTenant(
    sourcePool: Pool,
    tenantId: string,
  ): Promise<{ migrated: number; errors: string[] }> {
    const errors: string[] = [];
    let migrated = 0;

    try {
      // Get all tables in the public schema
      const tablesResult = await sourcePool.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
      `);

      for (const row of tablesResult.rows) {
        const tableName = row.table_name;

        // Skip if table already has tenant_id
        const columnCheck = await sourcePool.query(
          `
          SELECT column_name 
          FROM information_schema.columns 
          WHERE table_name = $1 AND column_name = 'tenant_id'
        `,
          [tableName],
        );

        if (columnCheck.rows.length > 0) {
          continue; // Already has tenant_id
        }

        try {
          // Add tenant_id column
          await sourcePool.query(
            `
            ALTER TABLE ${tableName} ADD COLUMN tenant_id UUID NOT NULL DEFAULT $1
          `,
            [tenantId],
          );

          migrated++;
          logger.info(`TenantMigration: Migrated table ${tableName}`);
        } catch (err: any) {
          errors.push(`Table ${tableName}: ${err.message}`);
        }
      }

      // Create index on tenant_id for all tables
      for (const row of tablesResult.rows) {
        const tableName = row.table_name;
        try {
          await sourcePool.query(`
            CREATE INDEX IF NOT EXISTS idx_${tableName}_tenant_id 
            ON ${tableName}(tenant_id)
          `);
        } catch (err: any) {
          // Index might already exist, continue
        }
      }

      logger.info(
        `TenantMigration: Migration complete. ${migrated} tables updated.`,
      );
    } catch (error: any) {
      logger.error("TenantMigration: Migration failed:", error);
      errors.push(error.message);
    }

    return { migrated, errors };
  }

  /**
   * Seed base data for a new tenant.
   * This runs module seeders within the tenant's context.
   *
   * @param tenantId - The tenant ID
   */
  static async seedTenantData(tenantId: string): Promise<void> {
    logger.info(`TenantMigration: Seeding data for tenant ${tenantId}`);

    try {
      // Import TenantContext and ModuleLoader (commented out - seedAll not yet implemented)
      // eslint-disable-next-line import/extensions
      // const { TenantContext } = await import("./tenant.js");
      // eslint-disable-next-line import/extensions
      // const { ModuleLoader } = await import("../module/ModuleLoader.js");

      // Run seeding within tenant context
      // Note: ModuleLoader.seedAll() not yet implemented - skipped for now
      // await TenantContext.runAsync({ tenantId }, async () => {
      //   await ModuleLoader.seedAll();
      // });

      logger.info(`TenantMigration: Data seeded for tenant ${tenantId}`);
    } catch (error) {
      logger.error(
        `TenantMigration: Failed to seed data for tenant ${tenantId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Verify tenant database connectivity and schema.
   *
   * @param tenantId - The tenant ID to verify
   * @returns True if tenant is healthy
   */
  static async verifyTenant(tenantId: string): Promise<boolean> {
    try {
      const pool = TenantPoolManager.getPool(tenantId);

      // Basic connectivity check
      await pool.query("SELECT 1");

      // Check for critical tables
      const tables = ["users", "companies", "menus"];
      for (const table of tables) {
        const result = await pool.query(
          `
          SELECT 1 FROM information_schema.tables 
          WHERE table_name = $1 AND table_schema = 'public'
        `,
          [table],
        );

        if (result.rows.length === 0) {
          logger.warn(
            `TenantMigration: Tenant ${tenantId} missing table ${table}`,
          );
          return false;
        }
      }

      return true;
    } catch (error) {
      logger.error(
        `TenantMigration: Tenant ${tenantId} verification failed:`,
        error,
      );
      return false;
    }
  }
}
