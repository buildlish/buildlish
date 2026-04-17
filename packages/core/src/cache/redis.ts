import Redis, { Redis as RedisClient, RedisOptions } from 'ioredis'
import { logger } from '../logger'

export class CacheClient {
  private client: RedisClient
  private retryExhausted = false
  private defaultTTL = 3600

  constructor(options?: RedisOptions) {
    const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379'

    this.client = new Redis(redisUrl, {
      maxRetriesPerRequest: 0,
      enableOfflineQueue: false,
      lazyConnect: true,
      retryStrategy: () => {
        this.retryExhausted = true
        return null // don't retry — run without cache
      },
      ...options
    })

    // Attempt initial connection without blocking
    this.client.connect().catch(() => {
      this.retryExhausted = true
    })

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    this.client.on('connect', () => {
      this.retryExhausted = false
      logger.info('Redis connected')
    })

    // Suppress all error/reconnect noise
    this.client.on('error', () => {})
    this.client.on('close', () => {})
    this.client.on('reconnecting', () => {})
  }

  private isAvailable(): boolean {
    return !this.retryExhausted && this.client.status === 'ready'
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isAvailable()) return null
    try {
      const value = await this.client.get(key)
      return value ? JSON.parse(value) : null
    } catch {
      return null
    }
  }

  async set<T>(
    key: string,
    value: T,
    ttl?: number
  ): Promise<boolean> {
    if (!this.isAvailable()) return false
    try {
      const serialized = JSON.stringify(value)
      const result = ttl
        ? await this.client.setex(key, ttl, serialized)
        : await this.client.setex(key, this.defaultTTL, serialized)
      return result === 'OK'
    } catch {
      return false
    }
  }

  async delete(key: string): Promise<boolean> {
    if (!this.isAvailable()) return false
    try {
      const result = await this.client.del(key)
      return result === 1
    } catch {
      return false
    }
  }

  async exists(key: string): Promise<boolean> {
    if (!this.isAvailable()) return false
    try {
      const result = await this.client.exists(key)
      return result === 1
    } catch {
      return false
    }
  }

  async increment(key: string, by = 1): Promise<number> {
    if (!this.isAvailable()) return 0
    try {
      return await this.client.incrby(key, by)
    } catch {
      return 0
    }
  }

  async expire(key: string, ttl: number): Promise<boolean> {
    if (!this.isAvailable()) return false
    try {
      const result = await this.client.expire(key, ttl)
      return result === 1
    } catch {
      return false
    }
  }

  async flush(): Promise<void> {
    if (!this.isAvailable()) return
    try {
      await this.client.flushall()
      logger.info('Redis cache flushed')
    } catch {
      // silently ignore
    }
  }

  async keys(pattern: string): Promise<string[]> {
    if (!this.isAvailable()) return []
    try {
      return await this.client.keys(pattern)
    } catch {
      return []
    }
  }

  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    if (!this.isAvailable()) return keys.map(() => null)
    try {
      const values = await this.client.mget(...keys)
      return values.map(value => value ? JSON.parse(value) : null)
    } catch {
      return keys.map(() => null)
    }
  }

  async mset(items: Record<string, any>, ttl?: number): Promise<boolean> {
    if (!this.isAvailable()) return false
    try {
      const pipeline = this.client.pipeline()

      for (const [key, value] of Object.entries(items)) {
        const serialized = JSON.stringify(value)
        pipeline.setex(key, ttl || this.defaultTTL, serialized)
      }

      await pipeline.exec()
      return true
    } catch {
      return false
    }
  }

  async remember<T>(
    key: string,
    ttl: number,
    callback: () => Promise<T>
  ): Promise<T> {
    const cached = await this.get<T>(key)

    if (cached !== null) {
      return cached
    }

    const value = await callback()
    await this.set(key, value, ttl)
    return value
  }

  async invalidate(pattern: string): Promise<number> {
    try {
      const keys = await this.keys(pattern)

      if (keys.length === 0) {
        return 0
      }

      const pipeline = this.client.pipeline()
      keys.forEach(key => pipeline.del(key))
      await pipeline.exec()

      return keys.length
    } catch (error) {
      logger.error(`Failed to invalidate keys with pattern: ${pattern}`, error)
      return 0
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      await this.client.ping()
      return true
    } catch {
      return false
    }
  }

  async disconnect(): Promise<void> {
    await this.client.quit()
  }

  getClient(): RedisClient {
    return this.client
  }
}

export const cache = new CacheClient()