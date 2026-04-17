import { Pool, PoolConfig, QueryResult } from 'pg'
import { logger } from '../logger'

/**
 * DatabaseRouter — routes SQL queries to the correct database pool.
 *
 * Supports 3 modes:
 *   1. SHARED (default) — all models use the primary DATABASE_URL
 *   2. DEDICATED — specific modules get their own database
 *   3. READ_REPLICA — reads go to replica, writes go to primary
 *
 * This enables:
 *   - Per-module database isolation (fleet on DB-A, CRM on DB-B)
 *   - Read replicas for heavy reporting modules
 *   - Gradual migration from shared → dedicated without code changes
 *   - PostgreSQL FDW for cross-database JOINs when needed
 *
 * Usage:
 *   // On gateway startup
 *   DatabaseRouter.addPool('primary', process.env.DATABASE_URL!)
 *   DatabaseRouter.addPool('fleet_db', process.env.FLEET_DATABASE_URL!)
 *   DatabaseRouter.addPool('read_replica', process.env.READ_REPLICA_URL!)
 *
 *   // Route specific models to specific databases
 *   DatabaseRouter.route('fleet_vehicles', 'fleet_db')
 *   DatabaseRouter.route('fleet_fuel_logs', 'fleet_db')
 *
 *   // Route reads for heavy tables to replica
 *   DatabaseRouter.routeReads('audit_logs', 'read_replica')
 *
 *   // Query (transparent — caller doesn't know which DB)
 *   const result = await DatabaseRouter.query('fleet_vehicles', sql, params)
 */

interface PoolEntry {
  pool: Pool
  url: string
  isReplica: boolean
}

interface RouteEntry {
  write: string   // pool name for writes
  read: string    // pool name for reads (can be different for replicas)
}

// Validate SQL identifiers to prevent injection in DDL statements
const SAFE_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/

function assertSafeIdentifier(name: string, context: string): void {
  if (!SAFE_IDENTIFIER.test(name)) {
    throw new Error(`DatabaseRouter: unsafe identifier in ${context}: "${name}"`)
  }
}

export class DatabaseRouter {
  private static pools = new Map<string, PoolEntry>()
  private static routes = new Map<string, RouteEntry>()     // tableName → pool mapping
  private static defaultPool = 'primary'
  private static fdwBridges = new Map<string, Set<string>>()  // poolName → set of remote table names available via FDW

  // ── Pool Management ──

  /** Add a named connection pool. */
  static addPool(name: string, url: string, options?: { isReplica?: boolean; maxConnections?: number }): void {
    if (this.pools.has(name)) {
      logger.warn(`DatabaseRouter: pool "${name}" already exists, skipping`)
      return
    }

    const poolConfig: PoolConfig = {
      connectionString: url,
      max: options?.maxConnections || 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    }

    const pool = new Pool(poolConfig)
    pool.on('error', (err) => {
      logger.error(`DatabaseRouter: pool "${name}" error: ${err.message}`)
    })

    this.pools.set(name, {
      pool,
      url,
      isReplica: options?.isReplica || false,
    })

    logger.info(`DatabaseRouter: pool "${name}" added (replica=${options?.isReplica || false})`)
  }

  /** Remove and close a pool. */
  static async removePool(name: string): Promise<void> {
    const entry = this.pools.get(name)
    if (!entry) return

    await entry.pool.end()
    this.pools.delete(name)

    // Remove any routes pointing to this pool
    for (const [table, route] of this.routes.entries()) {
      if (route.write === name || route.read === name) {
        this.routes.delete(table)
      }
    }

    logger.info(`DatabaseRouter: pool "${name}" removed`)
  }

  // ── Routing ──

  /** Route a table to a specific pool (both reads and writes). */
  static route(tableName: string, poolName: string): void {
    this.routes.set(tableName, { write: poolName, read: poolName })
    logger.info(`DatabaseRouter: "${tableName}" → pool "${poolName}"`)
  }

  /** Route reads for a table to a replica pool (writes still go to primary or the write pool). */
  static routeReads(tableName: string, replicaPoolName: string): void {
    const existing = this.routes.get(tableName)
    if (existing) {
      existing.read = replicaPoolName
    } else {
      this.routes.set(tableName, { write: this.defaultPool, read: replicaPoolName })
    }
    logger.info(`DatabaseRouter: "${tableName}" reads → pool "${replicaPoolName}"`)
  }

  /** Route an entire module's tables at once. */
  static routeModule(tableNames: string[], poolName: string): void {
    for (const table of tableNames) {
      this.route(table, poolName)
    }
  }

  // ── Query Execution ──

  /** Execute a query, routing to the correct pool based on the table name.
   *  For queries that don't target a specific table (e.g., schema operations),
   *  pass tableName as null to use the default pool. */
  static async query<T extends Record<string, any> = any>(
    tableName: string | null,
    text: string,
    params?: any[],
    options?: { forceWrite?: boolean },
  ): Promise<QueryResult<T>> {
    const pool = this.resolvePool(tableName, text, options?.forceWrite)
    return pool.query<T>(text, params)
  }

  /** Get one row. */
  static async getOne<T = any>(tableName: string | null, text: string, params?: any[]): Promise<T | null> {
    const result = await this.query<any>(tableName, text, params)
    return (result.rows[0] as T) || null
  }

  /** Get many rows. */
  static async getMany<T = any>(tableName: string | null, text: string, params?: any[]): Promise<T[]> {
    const result = await this.query<any>(tableName, text, params)
    return result.rows as T[]
  }

  /** Execute a write query (INSERT/UPDATE/DELETE). Always routes to the write pool. */
  static async execute(tableName: string | null, text: string, params?: any[]): Promise<number> {
    const result = await this.query(tableName, text, params, { forceWrite: true })
    return result.rowCount || 0
  }

  /** Run a transaction on the write pool for the given table. */
  static async transaction<T>(
    tableName: string | null,
    callback: (client: any) => Promise<T>,
  ): Promise<T> {
    const pool = this.resolvePool(tableName, 'BEGIN', true)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const result = await callback(client)
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  // ── FDW (Foreign Data Wrappers) ──

  /**
   * Setup a Foreign Data Wrapper so tables on one database can be queried
   * from another database transparently via SQL.
   *
   * This auto-creates:
   *   1. A foreign server pointing to the remote database
   *   2. User mapping for authentication
   *   3. Foreign tables that mirror the remote schema
   *
   * After setup, the local database can JOIN against remote tables as if local.
   */
  static async setupFDW(
    localPoolName: string,
    remotePoolName: string,
    remoteTables: string[],
  ): Promise<void> {
    const localEntry = this.pools.get(localPoolName)
    const remoteEntry = this.pools.get(remotePoolName)
    if (!localEntry || !remoteEntry) {
      logger.warn(`DatabaseRouter: FDW setup failed — pool not found`)
      return
    }

    // Validate identifiers before using in DDL
    assertSafeIdentifier(remotePoolName, 'FDW remotePoolName')
    for (const t of remoteTables) assertSafeIdentifier(t, 'FDW remoteTables')

    const serverName = `fdw_${remotePoolName}`
    const remoteUrl = new URL(remoteEntry.url.replace('postgres://', 'http://'))

    try {
      const client = await localEntry.pool.connect()
      try {
        // 1. Install extension
        await client.query(`CREATE EXTENSION IF NOT EXISTS postgres_fdw`)

        // 2. Create foreign server (or update)
        await client.query(`
          DO $$
          BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_foreign_server WHERE srvname = '${serverName}') THEN
              CREATE SERVER "${serverName}"
                FOREIGN DATA WRAPPER postgres_fdw
                OPTIONS (host '${remoteUrl.hostname}', port '${remoteUrl.port || '5432'}', dbname '${remoteUrl.pathname.slice(1)}');
            END IF;
          END $$
        `)

        // 3. User mapping
        const user = remoteUrl.username
        const password = remoteUrl.password
        await client.query(`
          DO $$
          BEGIN
            IF NOT EXISTS (
              SELECT 1 FROM pg_user_mappings
              WHERE srvname = '${serverName}' AND usename = current_user
            ) THEN
              CREATE USER MAPPING FOR CURRENT_USER
                SERVER "${serverName}"
                OPTIONS (user '${user}', password '${password}');
            END IF;
          END $$
        `)

        // 4. Import foreign tables into a dedicated schema
        const schemaName = `fdw_${remotePoolName}`
        await client.query(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`)

        for (const tableName of remoteTables) {
          await client.query(`
            DO $$
            BEGIN
              IF NOT EXISTS (
                SELECT 1 FROM information_schema.tables
                WHERE table_schema = '${schemaName}' AND table_name = '${tableName}'
              ) THEN
                IMPORT FOREIGN SCHEMA public
                  LIMIT TO ("${tableName}")
                  FROM SERVER "${serverName}"
                  INTO "${schemaName}";
              END IF;
            END $$
          `)
        }

        // Track which remote tables are available via FDW on this pool
        const existing = this.fdwBridges.get(localPoolName) || new Set()
        for (const t of remoteTables) existing.add(t)
        this.fdwBridges.set(localPoolName, existing)

        logger.info(`DatabaseRouter: FDW "${localPoolName}" → "${remotePoolName}" for tables [${remoteTables.join(', ')}]`)
      } finally {
        client.release()
      }
    } catch (err: any) {
      logger.error(`DatabaseRouter: FDW setup failed: ${err.message}`)
    }
  }

  /** Check if a table is available via FDW on a given pool. */
  static hasFDW(poolName: string, tableName: string): boolean {
    return this.fdwBridges.get(poolName)?.has(tableName) || false
  }

  /** Get the FDW schema-qualified table name for cross-DB queries. */
  static getFDWTableName(_localPoolName: string, remotePoolName: string, tableName: string): string {
    return `"fdw_${remotePoolName}"."${tableName}"`
  }

  // ── Info & Health ──

  /** Get the pool name that a table routes to (for write operations). */
  static getPoolForTable(tableName: string): string {
    return this.routes.get(tableName)?.write || this.defaultPool
  }

  /** Get the connection URL for a table's database. */
  static getUrlForTable(tableName: string): string | undefined {
    const poolName = this.getPoolForTable(tableName)
    return this.pools.get(poolName)?.url
  }

  /** Check if a table is on a dedicated (non-primary) database. */
  static isDedicated(tableName: string): boolean {
    const route = this.routes.get(tableName)
    return !!route && route.write !== this.defaultPool
  }

  /** Check if a table has a read replica configured. */
  static hasReadReplica(tableName: string): boolean {
    const route = this.routes.get(tableName)
    return !!route && route.read !== route.write
  }

  /** Health check all pools. */
  static async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {}
    for (const [name, entry] of this.pools.entries()) {
      try {
        await entry.pool.query('SELECT 1')
        results[name] = true
      } catch {
        results[name] = false
      }
    }
    return results
  }

  /** Get summary for dashboard/monitoring. */
  static getSummary(): {
    pools: Array<{ name: string; url: string; isReplica: boolean }>
    routes: Array<{ table: string; writePool: string; readPool: string }>
    fdw: Array<{ localPool: string; remoteTables: string[] }>
  } {
    return {
      pools: Array.from(this.pools.entries()).map(([name, e]) => ({
        name,
        url: e.url.replace(/:[^@]+@/, ':***@'), // mask password
        isReplica: e.isReplica,
      })),
      routes: Array.from(this.routes.entries()).map(([table, r]) => ({
        table,
        writePool: r.write,
        readPool: r.read,
      })),
      fdw: Array.from(this.fdwBridges.entries()).map(([pool, tables]) => ({
        localPool: pool,
        remoteTables: Array.from(tables),
      })),
    }
  }

  /** Close all pools. */
  static async closeAll(): Promise<void> {
    for (const [name, entry] of this.pools.entries()) {
      await entry.pool.end()
      logger.info(`DatabaseRouter: pool "${name}" closed`)
    }
    this.pools.clear()
    this.routes.clear()
    this.fdwBridges.clear()
  }

  // ── Private ──

  private static resolvePool(tableName: string | null, sql: string, forceWrite?: boolean): Pool {
    // Determine the pool name
    let poolName = this.defaultPool

    if (tableName) {
      const route = this.routes.get(tableName)
      if (route) {
        const isRead = !forceWrite && this.isReadQuery(sql)
        poolName = isRead ? route.read : route.write
      }
    }

    const entry = this.pools.get(poolName)
    if (!entry) {
      // Fallback to primary pool
      const primary = this.pools.get(this.defaultPool)
      if (!primary) {
        throw new Error(`DatabaseRouter: no pool available (requested "${poolName}", no primary)`)
      }
      return primary.pool
    }

    return entry.pool
  }

  private static isReadQuery(sql: string): boolean {
    const trimmed = sql.trimStart().toUpperCase()
    return trimmed.startsWith('SELECT') || trimmed.startsWith('WITH')
  }
}
