import { Pool, PoolConfig } from "pg";
import { logger } from "../logger";
import { config } from "../config";

interface PoolEntry {
  pool: Pool;
  url: string;
  lastAccessed: number;
}

/**
 * TenantPoolManager — manages one pg.Pool per tenant database.
 *
 * Pools are created lazily on first access and cached.
 * LRU eviction drains idle pools when the count exceeds TENANT_MAX_POOLS.
 */
export class TenantPoolManager {
  private static pools = new Map<string, PoolEntry>();
  private static systemPool: Pool | null = null;

  private static maxPools = parseInt(process.env.TENANT_MAX_POOLS || "50", 10);
  private static poolSize = parseInt(
    process.env.DATABASE_POOL_SIZE || "20",
    10,
  );

  // ── System Pool (tenant registry DB) ──

  /** Initialize the system/registry database pool (DATABASE_URL). */
  static initSystemPool(url: string): void {
    if (this.systemPool) return;
    const poolOpts: PoolConfig = {
      connectionString: url,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    };
    if (config.isSupabase()) {
      poolOpts.ssl = { rejectUnauthorized: false };
    }
    this.systemPool = new Pool(poolOpts);
    this.systemPool.on("error", (err) => {
      logger.error(`TenantPoolManager: system pool error: ${err.message}`);
    });
    logger.info("TenantPoolManager: system pool initialized");
  }

  /** Get the system/registry database pool. */
  static getSystemPool(): Pool {
    if (!this.systemPool) {
      throw new Error(
        "TenantPoolManager: system pool not initialized. Call initSystemPool() first.",
      );
    }
    return this.systemPool;
  }

  // ── Tenant Pools ──

  /** Register a tenant's database URL (does NOT create pool yet). */
  static addTenant(tenantId: string, dbUrl: string): void {
    const existing = this.pools.get(tenantId);
    if (existing) {
      existing.lastAccessed = Date.now();
      return;
    }

    // Create pool lazily — just store config. `connectionTimeoutMillis`
    // is set generously to absorb the boot-burst: a fresh gateway
    // process seeds 80+ modules' menus/views/data in parallel, which can
    // briefly queue >20 concurrent queries against the tenant pool.
    // `DATABASE_CONN_TIMEOUT_MS` overrides the default (30s) for prod
    // deployments that prefer fast-fail behavior.
    const connTimeoutEnv = parseInt(process.env.DATABASE_CONN_TIMEOUT_MS || '', 10)
    const connTimeout = Number.isFinite(connTimeoutEnv) && connTimeoutEnv > 0
      ? connTimeoutEnv
      : 30_000
    const poolConfig: PoolConfig = {
      connectionString: dbUrl,
      max: this.poolSize,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: connTimeout,
    };
    if (config.isSupabase()) {
      poolConfig.ssl = { rejectUnauthorized: false };
    }

    const pool = new Pool(poolConfig);
    pool.on("error", (err) => {
      logger.error(
        `TenantPoolManager: tenant "${tenantId}" pool error: ${err.message}`,
      );
    });

    this.pools.set(tenantId, {
      pool,
      url: dbUrl,
      lastAccessed: Date.now(),
    });

    logger.info(`TenantPoolManager: pool created for tenant "${tenantId}"`);

    // Evict LRU pools if over limit
    this.evictIfNeeded();
  }

  /** Get the pool for a tenant. Throws if tenant is not registered. */
  static getPool(tenantId: string): Pool {
    const entry = this.pools.get(tenantId);
    if (!entry) {
      throw new Error(
        `TenantPoolManager: no pool for tenant "${tenantId}". Was the tenant resolved?`,
      );
    }
    entry.lastAccessed = Date.now();
    return entry.pool;
  }

  /** Check if a pool exists for the given tenant. */
  static hasPool(tenantId: string): boolean {
    return this.pools.has(tenantId);
  }

  /** Remove and close a tenant's pool. */
  static async removeTenant(tenantId: string): Promise<void> {
    const entry = this.pools.get(tenantId);
    if (!entry) return;
    try {
      await entry.pool.end();
    } catch (err: any) {
      logger.warn(
        `TenantPoolManager: error closing pool for "${tenantId}": ${err.message}`,
      );
    }
    this.pools.delete(tenantId);
    logger.info(`TenantPoolManager: pool removed for tenant "${tenantId}"`);
  }

  // ── LRU Eviction ──

  private static async evictIfNeeded(): Promise<void> {
    if (this.pools.size <= this.maxPools) return;

    // Sort by lastAccessed ascending (oldest first)
    const entries = Array.from(this.pools.entries()).sort(
      (a, b) => a[1].lastAccessed - b[1].lastAccessed,
    );

    const toEvict = entries.slice(0, this.pools.size - this.maxPools);
    for (const [tenantId, entry] of toEvict) {
      try {
        await entry.pool.end();
      } catch {
        /* ignore */
      }
      this.pools.delete(tenantId);
      logger.info(
        `TenantPoolManager: evicted idle pool for tenant "${tenantId}"`,
      );
    }
  }

  // ── Health & Lifecycle ──

  /** Health check all tenant pools. */
  static async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    // System pool
    if (this.systemPool) {
      try {
        await this.systemPool.query("SELECT 1");
        results["__system__"] = true;
      } catch {
        results["__system__"] = false;
      }
    }

    // Tenant pools
    for (const [tenantId, entry] of this.pools.entries()) {
      try {
        await entry.pool.query("SELECT 1");
        results[tenantId] = true;
      } catch {
        results[tenantId] = false;
      }
    }

    return results;
  }

  /** Get stats for monitoring. */
  static getStats(): {
    systemPool: boolean;
    tenantCount: number;
    maxPools: number;
    tenants: Array<{ id: string; lastAccessed: Date }>;
  } {
    return {
      systemPool: !!this.systemPool,
      tenantCount: this.pools.size,
      maxPools: this.maxPools,
      tenants: Array.from(this.pools.entries()).map(([id, e]) => ({
        id,
        lastAccessed: new Date(e.lastAccessed),
      })),
    };
  }

  /** Close all pools (system + tenants). Call on graceful shutdown. */
  static async closeAll(): Promise<void> {
    for (const [tenantId, entry] of this.pools.entries()) {
      try {
        await entry.pool.end();
      } catch {
        /* ignore */
      }
      logger.info(`TenantPoolManager: pool closed for tenant "${tenantId}"`);
    }
    this.pools.clear();

    if (this.systemPool) {
      await this.systemPool.end();
      this.systemPool = null;
      logger.info("TenantPoolManager: system pool closed");
    }
  }
}
