export { cache, CacheClient } from './redis'
export { MemoryCache } from './memory'

export interface CacheOptions {
  ttl?: number
  prefix?: string
}

export interface CacheInterface {
  get<T>(key: string): Promise<T | null>
  set<T>(key: string, value: T, ttl?: number): Promise<boolean>
  delete(key: string): Promise<boolean>
  exists(key: string): Promise<boolean>
  flush(): Promise<void>
}