import { TenantPoolManager } from "./TenantPoolManager";
import { logger } from "../logger";

export interface TenantEntry {
  id: string;
  code: string;
  name: string;
  database_url: string;
  database_name?: string;
  status: "active" | "suspended" | "deleted";
  created_at: Date;
  config: Record<string, any>;
}

/**
 * TenantRegistry — reads/writes the `tenants` table in the system database.
 *
 * The system database is the DATABASE_URL — it stores the tenant registry only
 * when TENANT_STRATEGY=database. Each tenant row maps a subdomain code to a
 * PostgreSQL connection string.
 */
export class TenantRegistry {
  private static cache = new Map<string, TenantEntry>();
  private static cacheById = new Map<string, TenantEntry>();
  private static cacheTTL = 60_000; // 1 minute
  private static lastCacheRefresh = 0;

  /** Auto-create the tenants table in the system DB if it doesn't exist. */
  static async ensureSystemTable(): Promise<void> {
    const pool = TenantPoolManager.getSystemPool();
    await pool.query(`
      CREATE TABLE IF NOT EXISTS tenants (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        code VARCHAR(100) UNIQUE NOT NULL,
        name VARCHAR(255),
        database_url TEXT NOT NULL,
        database_name VARCHAR(100),
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        config JSONB NOT NULL DEFAULT '{}'
      )
    `);
    logger.info("TenantRegistry: system table ensured");
  }

  /** Look up a tenant by subdomain code (e.g., "tenant1"). */
  static async resolveByCode(code: string): Promise<TenantEntry | null> {
    // Check cache
    if (this.isCacheFresh()) {
      const cached = this.cache.get(code);
      if (cached) return cached;
    }

    const pool = TenantPoolManager.getSystemPool();
    const result = await pool.query<TenantEntry>(
      "SELECT * FROM tenants WHERE code = $1",
      [code],
    );
    const tenant = result.rows[0] || null;

    if (tenant) {
      this.cache.set(tenant.code, tenant);
      this.cacheById.set(tenant.id, tenant);
    }

    return tenant;
  }

  /** Look up a tenant by UUID. */
  static async resolveById(id: string): Promise<TenantEntry | null> {
    if (this.isCacheFresh()) {
      const cached = this.cacheById.get(id);
      if (cached) return cached;
    }

    const pool = TenantPoolManager.getSystemPool();
    const result = await pool.query<TenantEntry>(
      "SELECT * FROM tenants WHERE id = $1",
      [id],
    );
    const tenant = result.rows[0] || null;

    if (tenant) {
      this.cache.set(tenant.code, tenant);
      this.cacheById.set(tenant.id, tenant);
    }

    return tenant;
  }

  /** Register a new tenant in the system DB. */
  static async register(
    code: string,
    name: string,
    databaseUrl: string,
    databaseName?: string,
    tenantConfig?: Record<string, any>,
  ): Promise<TenantEntry> {
    const pool = TenantPoolManager.getSystemPool();
    const result = await pool.query<TenantEntry>(
      `INSERT INTO tenants (code, name, database_url, database_name, config)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        code,
        name,
        databaseUrl,
        databaseName || null,
        JSON.stringify(tenantConfig || {}),
      ],
    );
    const tenant = result.rows[0];

    if (!tenant) {
      throw new Error(`Failed to create tenant: ${code}`);
    }

    this.cache.set(tenant.code, tenant);
    this.cacheById.set(tenant.id, tenant);

    logger.info(`TenantRegistry: registered tenant "${code}" (${tenant.id})`);
    return tenant;
  }

  /** List all tenants. */
  static async list(includeInactive = false): Promise<TenantEntry[]> {
    const pool = TenantPoolManager.getSystemPool();
    const sql = includeInactive
      ? "SELECT * FROM tenants ORDER BY created_at"
      : "SELECT * FROM tenants WHERE status = 'active' ORDER BY created_at";
    const result = await pool.query<TenantEntry>(sql);
    return result.rows;
  }

  /** Update tenant details. */
  static async update(
    id: string,
    data: Partial<Pick<TenantEntry, "name" | "config" | "status">>,
  ): Promise<TenantEntry | null> {
    const pool = TenantPoolManager.getSystemPool();
    const sets: string[] = [];
    const params: any[] = [id];
    let paramCount = 1;

    if (data.name !== undefined) {
      paramCount++;
      sets.push(`name = $${paramCount}`);
      params.push(data.name);
    }
    if (data.config !== undefined) {
      paramCount++;
      sets.push(`config = $${paramCount}`);
      params.push(JSON.stringify(data.config));
    }
    if (data.status !== undefined) {
      paramCount++;
      sets.push(`status = $${paramCount}`);
      params.push(data.status);
    }

    if (sets.length === 0) return this.resolveById(id);

    const result = await pool.query<TenantEntry>(
      `UPDATE tenants SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
      params,
    );
    const tenant = result.rows[0] || null;

    if (tenant) {
      this.cache.set(tenant.code, tenant);
      this.cacheById.set(tenant.id, tenant);
    }

    return tenant;
  }

  /** Suspend a tenant. */
  static async suspend(id: string): Promise<void> {
    await this.update(id, { status: "suspended" });
    logger.info(`TenantRegistry: tenant "${id}" suspended`);
  }

  /** Activate a tenant. */
  static async activate(id: string): Promise<void> {
    await this.update(id, { status: "active" });
    logger.info(`TenantRegistry: tenant "${id}" activated`);
  }

  /** Delete a tenant record (soft — sets status to deleted). */
  static async remove(id: string): Promise<void> {
    await this.update(id, { status: "deleted" });
    this.invalidateCache(id);
    logger.info(`TenantRegistry: tenant "${id}" marked as deleted`);
  }

  /** Clear caches. */
  static invalidateCache(id?: string): void {
    if (id) {
      const entry = this.cacheById.get(id);
      if (entry) this.cache.delete(entry.code);
      this.cacheById.delete(id);
    } else {
      this.cache.clear();
      this.cacheById.clear();
      this.lastCacheRefresh = 0;
    }
  }

  /** Refresh the full cache. */
  static async refreshCache(): Promise<void> {
    const tenants = await this.list(true);
    this.cache.clear();
    this.cacheById.clear();
    for (const t of tenants) {
      this.cache.set(t.code, t);
      this.cacheById.set(t.id, t);
    }
    this.lastCacheRefresh = Date.now();
  }

  private static isCacheFresh(): boolean {
    return Date.now() - this.lastCacheRefresh < this.cacheTTL;
  }
}
