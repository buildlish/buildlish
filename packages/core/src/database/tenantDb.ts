import { Pool, QueryResult } from 'pg'
import { db as singletonDb } from './connection'
import { TenantContext } from './tenant'
import { TenantPoolManager } from './TenantPoolManager'
import { logger } from '../logger'

/**
 * Tenant-aware database proxy.
 *
 * When TENANT_STRATEGY=database:
 *   Resolves the Pool from TenantContext → TenantPoolManager on every call.
 *   Each tenant's queries go to their own database.
 *
 * When TENANT_STRATEGY=row (default):
 *   Falls back to the singleton `db` (same single-database behavior as before).
 *
 * The interface matches DatabaseConnection exactly so it's a drop-in replacement.
 */

function getStrategy(): string {
  return process.env.TENANT_STRATEGY || 'row'
}

function resolvePool(): Pool {
  if (getStrategy() !== 'database') {
    const pool = singletonDb.getPool()
    if (!pool) throw new Error('tenantDb: singleton database pool not initialized')
    return pool
  }

  const tenantId = TenantContext.getTenantId()
  return TenantPoolManager.getPool(tenantId)
}

export const tenantDb = {
  async query<T extends Record<string, any> = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
    const pool = resolvePool()
    const start = Date.now()

    try {
      const result = await pool.query<T>(text, params)
      const duration = Date.now() - start
      if (process.env.LOG_QUERIES === 'true') {
        logger.debug('tenantDb query', { query: text, params, duration, rows: result.rowCount })
      }
      return result
    } catch (error) {
      logger.error('tenantDb query failed', { query: text, params, error })
      throw error
    }
  },

  async execute(text: string, params?: any[]): Promise<number> {
    const result = await tenantDb.query(text, params)
    return result.rowCount || 0
  },

  async getOne<T = any>(text: string, params?: any[]): Promise<T | null> {
    const result = await tenantDb.query(text, params)
    return (result.rows[0] as T) || null
  },

  async getMany<T = any>(text: string, params?: any[]): Promise<T[]> {
    const result = await tenantDb.query(text, params)
    return result.rows as T[]
  },

  async transaction<T = any>(callback: (client: any) => Promise<T>): Promise<T> {
    const pool = resolvePool()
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
  },

  async healthCheck(): Promise<boolean> {
    try {
      await tenantDb.query('SELECT 1')
      return true
    } catch {
      return false
    }
  },

  /** Get the underlying Pool (for advanced use). */
  getPool(): Pool {
    return resolvePool()
  },
}
