import { logger } from '../logger'
import { cache } from '../cache/redis'
import { DatabaseRouter } from '../database/DatabaseRouter'

export interface ServiceManifest {
  code: string
  name: string
  version: string
  language: 'typescript' | 'python' | 'go' | string
  baseUrl: string
  port: number
  models: string[]          // table names this service owns
  views?: any[]             // view definitions to seed
  menus?: any[]             // menu definitions to seed
  app?: {
    name: string
    icon?: string
    color?: string
    category?: string
    description?: string
    sequence?: number
  }
  dependencies?: string[]
  /** Optional dedicated database URL for this module's tables.
   *  When set, the gateway's DatabaseRouter routes queries for these
   *  models to a separate connection pool. Omit to use the shared DB. */
  databaseUrl?: string
  /** Database mode: 'shared' (default) | 'dedicated' | 'replica' */
  databaseMode?: 'shared' | 'dedicated' | 'replica'

  /** Optional gRPC port on the same host as baseUrl. When set together
   *  with transport === 'grpc', cross-service calls are routed through
   *  the gRPC transport instead of HTTP. */
  grpcPort?: number

  /** Fully-qualified gRPC endpoint (host:port). Overrides grpcPort. */
  grpcEndpoint?: string

  /** Preferred transport for outbound calls to this service. Default
   *  'http' — opt in to gRPC per-service. */
  transport?: 'http' | 'grpc'
}

export interface ServiceEntry {
  manifest: ServiceManifest
  status: 'healthy' | 'unhealthy' | 'unknown'
  lastHealthCheck?: string   // ISO string for Redis serialization
  registeredAt: string       // ISO string for Redis serialization
}

// Redis key constants
const REDIS_SERVICES_KEY = 'buildlish:services'           // Hash: code → ServiceEntry JSON
const REDIS_MODEL_MAP_KEY = 'buildlish:model_to_service'  // Hash: tableName → service code

/**
 * ServiceRegistry — shared across gateway replicas via Redis.
 *
 * Falls back to in-memory maps when Redis is unavailable, so single-instance
 * deployments work identically to before. When Redis IS available, every
 * gateway replica sees the same service state — no per-instance registration.
 */
export class ServiceRegistry {
  // In-memory cache (always kept in sync as a fast-path)
  private static services = new Map<string, ServiceEntry>()
  private static modelToService = new Map<string, string>()
  private static healthCheckInterval: ReturnType<typeof setInterval> | null = null

  // ── Registration ──

  /** Register a remote service (persists to Redis if available) */
  static async register(manifest: ServiceManifest): Promise<void> {
    const entry: ServiceEntry = {
      manifest,
      status: 'unknown',
      registeredAt: new Date().toISOString(),
    }

    // In-memory
    this.services.set(manifest.code, entry)
    for (const tableName of manifest.models) {
      this.modelToService.set(tableName, manifest.code)
    }

    // Redis (best-effort — works without it)
    try {
      const client = cache.getClient()
      if (client.status === 'ready') {
        const pipeline = client.pipeline()
        pipeline.hset(REDIS_SERVICES_KEY, manifest.code, JSON.stringify(entry))
        for (const tableName of manifest.models) {
          pipeline.hset(REDIS_MODEL_MAP_KEY, tableName, manifest.code)
        }
        await pipeline.exec()
      }
    } catch {
      // Redis unavailable — in-memory only
    }

    // Auto-route models to dedicated database if manifest specifies one
    if (manifest.databaseUrl && manifest.databaseMode !== 'shared') {
      const poolName = `svc_${manifest.code}`
      DatabaseRouter.addPool(poolName, manifest.databaseUrl, {
        isReplica: manifest.databaseMode === 'replica',
      })

      if (manifest.databaseMode === 'replica') {
        // Replica mode: reads go to this DB, writes go to primary
        for (const tableName of manifest.models) {
          DatabaseRouter.routeReads(tableName, poolName)
        }
      } else {
        // Dedicated mode: all queries go to this DB
        DatabaseRouter.routeModule(manifest.models, poolName)
      }
    }

    logger.info(`Service registered: ${manifest.code} (${manifest.language}) → ${manifest.baseUrl} [${manifest.models.join(', ')}]`)
  }

  /** Unregister a service by code */
  static async unregister(code: string): Promise<boolean> {
    const entry = this.services.get(code)
    if (!entry) return false

    // In-memory
    for (const tableName of entry.manifest.models) {
      if (this.modelToService.get(tableName) === code) {
        this.modelToService.delete(tableName)
      }
    }
    this.services.delete(code)

    // Redis
    try {
      const client = cache.getClient()
      if (client.status === 'ready') {
        const pipeline = client.pipeline()
        pipeline.hdel(REDIS_SERVICES_KEY, code)
        for (const tableName of entry.manifest.models) {
          pipeline.hdel(REDIS_MODEL_MAP_KEY, tableName)
        }
        await pipeline.exec()
      }
    } catch {}

    // Remove dedicated pool if one was created
    const poolName = `svc_${code}`
    DatabaseRouter.removePool(poolName).catch(() => {})

    logger.info(`Service unregistered: ${code}`)
    return true
  }

  // ── Lookups (fast, in-memory) ──

  static getServiceForModel(tableName: string): string | undefined {
    return this.modelToService.get(tableName)
  }

  static isLocalModel(tableName: string): boolean {
    return !this.modelToService.has(tableName)
  }

  static getService(code: string): ServiceEntry | undefined {
    return this.services.get(code)
  }

  static getAllServices(): Map<string, ServiceEntry> {
    return this.services
  }

  static getBaseUrlForModel(tableName: string): string | undefined {
    const code = this.modelToService.get(tableName)
    if (!code) return undefined
    return this.services.get(code)?.manifest.baseUrl
  }

  // ── Sync from Redis (run on gateway startup) ──

  /** Load all services from Redis into in-memory maps.
   *  Call once on gateway boot so new replicas pick up existing registrations. */
  static async syncFromRedis(): Promise<void> {
    try {
      const client = cache.getClient()
      if (client.status !== 'ready') return

      const [servicesHash, modelHash] = await Promise.all([
        client.hgetall(REDIS_SERVICES_KEY),
        client.hgetall(REDIS_MODEL_MAP_KEY),
      ])

      // Services
      for (const [code, json] of Object.entries(servicesHash)) {
        try {
          const entry = JSON.parse(json) as ServiceEntry
          this.services.set(code, entry)
        } catch {}
      }

      // Model → service mapping
      for (const [tableName, code] of Object.entries(modelHash)) {
        this.modelToService.set(tableName, code)
      }

      if (this.services.size > 0) {
        logger.info(`Synced ${this.services.size} service(s) from Redis`)
      }
    } catch {
      // Redis not available — start clean
    }
  }

  // ── Health Checks ──

  static async checkHealth(code: string): Promise<boolean> {
    const entry = this.services.get(code)
    if (!entry) return false

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 5000)

      const res = await fetch(`${entry.manifest.baseUrl}/health`, {
        signal: controller.signal,
      })
      clearTimeout(timeout)

      const healthy = res.ok
      entry.status = healthy ? 'healthy' : 'unhealthy'
      entry.lastHealthCheck = new Date().toISOString()

      // Persist status to Redis so other replicas see it
      this.persistStatus(code, entry)

      return healthy
    } catch {
      entry.status = 'unhealthy'
      entry.lastHealthCheck = new Date().toISOString()
      this.persistStatus(code, entry)
      return false
    }
  }

  static async checkAllHealth(): Promise<void> {
    const checks = Array.from(this.services.keys()).map(code => this.checkHealth(code))
    await Promise.allSettled(checks)
  }

  static startHealthChecks(intervalMs = 15_000): void {
    if (this.healthCheckInterval) return
    this.healthCheckInterval = setInterval(() => this.checkAllHealth(), intervalMs)
    this.checkAllHealth().catch(() => {})
  }

  static stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
    }
  }

  // ── Summary ──

  static getSummary(): Array<{
    code: string
    name: string
    language: string
    baseUrl: string
    status: string
    models: string[]
    registeredAt: string
    lastHealthCheck?: string
  }> {
    return Array.from(this.services.values()).map(entry => ({
      code: entry.manifest.code,
      name: entry.manifest.name,
      language: entry.manifest.language,
      baseUrl: entry.manifest.baseUrl,
      status: entry.status,
      models: entry.manifest.models,
      registeredAt: entry.registeredAt,
      lastHealthCheck: entry.lastHealthCheck,
    }))
  }

  static reset(): void {
    this.stopHealthChecks()
    this.services.clear()
    this.modelToService.clear()
  }

  // ── Private ──

  private static async persistStatus(code: string, entry: ServiceEntry): Promise<void> {
    try {
      const client = cache.getClient()
      if (client.status === 'ready') {
        await client.hset(REDIS_SERVICES_KEY, code, JSON.stringify(entry))
      }
    } catch {}
  }
}
