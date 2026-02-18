import { logger as _logger } from '../logger'

interface CacheEntry<T> {
  value: T
  expiry: number | null
}

export class MemoryCache {
  private cache = new Map<string, CacheEntry<any>>()
  private cleanupInterval: NodeJS.Timeout | null = null

  constructor() {
    this.startCleanup()
  }

  private startCleanup() {
    this.cleanupInterval = setInterval(() => {
      this.cleanup()
    }, 60000)
  }

  private cleanup() {
    const now = Date.now()
    for (const [key, entry] of this.cache.entries()) {
      if (entry.expiry && entry.expiry <= now) {
        this.cache.delete(key)
      }
    }
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key)

    if (!entry) {
      return null
    }

    if (entry.expiry && entry.expiry <= Date.now()) {
      this.cache.delete(key)
      return null
    }

    return entry.value as T
  }

  set<T>(key: string, value: T, ttl?: number): boolean {
    const expiry = ttl ? Date.now() + ttl * 1000 : null

    this.cache.set(key, {
      value,
      expiry
    })

    return true
  }

  delete(key: string): boolean {
    return this.cache.delete(key)
  }

  exists(key: string): boolean {
    const entry = this.cache.get(key)

    if (!entry) {
      return false
    }

    if (entry.expiry && entry.expiry <= Date.now()) {
      this.cache.delete(key)
      return false
    }

    return true
  }

  flush(): void {
    this.cache.clear()
  }

  size(): number {
    return this.cache.size
  }

  keys(): string[] {
    return Array.from(this.cache.keys())
  }

  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval)
      this.cleanupInterval = null
    }
    this.cache.clear()
  }
}