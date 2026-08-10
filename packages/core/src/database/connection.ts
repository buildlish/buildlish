import { Pool, PoolConfig, QueryResult } from 'pg'
import { logger } from '../logger'
import { config } from '../config'

class DatabaseConnection {
  private pool: Pool | null = null
  private isConnected = false

  constructor() {
    this.initializePool()
  }

  private initializePool() {
    const databaseUrl = config.getDatabaseUrl()

    if (!databaseUrl) {
      logger.warn('Database URL not configured')
      return
    }

    // `DATABASE_CONN_TIMEOUT_MS` overrides the pool-acquire timeout.
    // Default: 30s in dev / on Supabase (absorbs boot-burst from many
    // modules seeding in parallel), explicit env value otherwise.
    const connTimeoutEnv = parseInt(process.env.DATABASE_CONN_TIMEOUT_MS || '', 10)
    const connTimeout = Number.isFinite(connTimeoutEnv) && connTimeoutEnv > 0
      ? connTimeoutEnv
      : (config.isSupabase() ? 10000 : 30000)
    const poolConfig: PoolConfig = {
      connectionString: databaseUrl,
      max: config.get('DATABASE_POOL_SIZE') || 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: connTimeout,
    }

    // Supabase (and most hosted PG providers) require SSL
    if (config.isSupabase()) {
      poolConfig.ssl = { rejectUnauthorized: false }
      logger.info('Database provider: Supabase (SSL enabled)')
    }

    this.pool = new Pool(poolConfig)

    this.pool.on('error', (err) => {
      logger.error('Unexpected database error', err)
    })

    this.pool.on('connect', () => {
      logger.info('Database pool connection established')
      this.isConnected = true
    })

    this.pool.on('remove', () => {
      logger.debug('Database client removed from pool')
    })
  }

  async query<T extends Record<string, any> = any>(text: string, params?: any[]): Promise<QueryResult<T>> {
    if (!this.pool) {
      throw new Error('Database pool not initialized')
    }

    const start = Date.now()

    try {
      const result = await this.pool.query<T>(text, params)

      const duration = Date.now() - start
      if (String(config.get('LOG_QUERIES')) === 'true') {
        logger.debug('Database query executed', {
          query: text,
          params,
          duration,
          rows: result.rowCount
        })
      }

      return result
    } catch (error) {
      logger.error('Database query failed', {
        query: text,
        params,
        error
      })
      throw error
    }
  }

  async execute(text: string, params?: any[]): Promise<number> {
    const result = await this.query(text, params)
    return result.rowCount || 0
  }

  async getOne<T = any>(text: string, params?: any[]): Promise<T | null> {
    const result = await this.query(text, params)
    return (result.rows[0] as T) || null
  }

  async getMany<T = any>(text: string, params?: any[]): Promise<T[]> {
    const result = await this.query(text, params)
    return result.rows as T[]
  }

  async transaction<T = any>(
    callback: (client: any) => Promise<T>
  ): Promise<T> {
    if (!this.pool) {
      throw new Error('Database pool not initialized')
    }

    const client = await this.pool.connect()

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

  async healthCheck(): Promise<boolean> {
    try {
      await this.query('SELECT 1')
      return true
    } catch {
      return false
    }
  }

  async close(): Promise<void> {
    if (this.pool) {
      await this.pool.end()
      this.isConnected = false
      logger.info('Database pool closed')
    }
  }

  getPool(): Pool | null {
    return this.pool
  }

  connected(): boolean {
    return this.isConnected
  }
}

export const db = new DatabaseConnection()