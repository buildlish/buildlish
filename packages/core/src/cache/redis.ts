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
      retryStrategy: (times) => {
        if (times > 3) {
          this.retryExhausted = true
          logger.warn('Redis unavailable after 3 attempts — running without cache')
          return null // stop reconnecting
        }
        return Math.min(times * 500, 2000)
      },
      ...options
    })

    // Attempt initial connection without blocking
    this.client.connect().catch(() => {
      // Handled by retryStrategy
    })

    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    this.client.on('connect', () => {

      this.retryExhausted = false
      logger.info('Redis connected successfully')
    })

    this.client.on('error', () => {
      // Suppress error logs once retries are exhausted
      if (!this.retryExhausted) {
        logger.warn('Redis connection error')
      }
    })

    this.client.on('close', () => {
      // connection closed
    })

    this.client.on('reconnecting', () => {
      if (!this.retryExhausted) {
        logger.info('Redis reconnecting...')
      }
    })
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key)
      return value ? JSON.parse(value) : null
    } catch (error) {
      logger.error(`Failed to get cache key: ${key}`, error)
      return null
    }
  }

  async set<T>(
    key: string,
    value: T,
    ttl?: number
  ): Promise<boolean> {
    try {
      const serialized = JSON.stringify(value)
      const result = ttl
        ? await this.client.setex(key, ttl, serialized)
        : await this.client.setex(key, this.defaultTTL, serialized)
      return result === 'OK'
    } catch (error) {
      logger.error(`Failed to set cache key: ${key}`, error)
      return false
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const result = await this.client.del(key)
      return result === 1
    } catch (error) {
      logger.error(`Failed to delete cache key: ${key}`, error)
      return false
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key)
      return result === 1
    } catch (error) {
      logger.error(`Failed to check cache key existence: ${key}`, error)
      return false
    }
  }

  async increment(key: string, by = 1): Promise<number> {
    try {
      return await this.client.incrby(key, by)
    } catch (error) {
      logger.error(`Failed to increment cache key: ${key}`, error)
      return 0
    }
  }

  async expire(key: string, ttl: number): Promise<boolean> {
    try {
      const result = await this.client.expire(key, ttl)
      return result === 1
    } catch (error) {
      logger.error(`Failed to set expiration for key: ${key}`, error)
      return false
    }
  }

  async flush(): Promise<void> {
    try {
      await this.client.flushall()
      logger.info('Redis cache flushed')
    } catch (error) {
      logger.error('Failed to flush cache', error)
    }
  }

  async keys(pattern: string): Promise<string[]> {
    try {
      return await this.client.keys(pattern)
    } catch (error) {
      logger.error(`Failed to get keys with pattern: ${pattern}`, error)
      return []
    }
  }

  async mget<T>(keys: string[]): Promise<(T | null)[]> {
    try {
      const values = await this.client.mget(...keys)
      return values.map(value => value ? JSON.parse(value) : null)
    } catch (error) {
      logger.error('Failed to get multiple cache keys', error)
      return keys.map(() => null)
    }
  }

  async mset(items: Record<string, any>, ttl?: number): Promise<boolean> {
    try {
      const pipeline = this.client.pipeline()

      for (const [key, value] of Object.entries(items)) {
        const serialized = JSON.stringify(value)
        pipeline.setex(key, ttl || this.defaultTTL, serialized)
      }

      await pipeline.exec()
      return true
    } catch (error) {
      logger.error('Failed to set multiple cache keys', error)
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