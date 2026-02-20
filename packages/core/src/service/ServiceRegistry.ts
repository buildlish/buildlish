import { logger } from '../logger'

export interface ServiceManifest {
  code: string
  name: string
  version: string
  language: 'typescript' | 'python'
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
}

export interface ServiceEntry {
  manifest: ServiceManifest
  status: 'healthy' | 'unhealthy' | 'unknown'
  lastHealthCheck?: Date
  registeredAt: Date
}

export class ServiceRegistry {
  private static services = new Map<string, ServiceEntry>()
  private static modelToService = new Map<string, string>()
  private static healthCheckInterval: ReturnType<typeof setInterval> | null = null

  /** Register a remote service */
  static register(manifest: ServiceManifest): void {
    const entry: ServiceEntry = {
      manifest,
      status: 'unknown',
      registeredAt: new Date(),
    }
    this.services.set(manifest.code, entry)

    for (const tableName of manifest.models) {
      this.modelToService.set(tableName, manifest.code)
    }

    logger.info(`Service registered: ${manifest.code} (${manifest.language}) → ${manifest.baseUrl} [${manifest.models.join(', ')}]`)
  }

  /** Unregister a service by code */
  static unregister(code: string): boolean {
    const entry = this.services.get(code)
    if (!entry) return false

    for (const tableName of entry.manifest.models) {
      if (this.modelToService.get(tableName) === code) {
        this.modelToService.delete(tableName)
      }
    }

    this.services.delete(code)
    logger.info(`Service unregistered: ${code}`)
    return true
  }

  /** Get the service code that owns a given table name */
  static getServiceForModel(tableName: string): string | undefined {
    return this.modelToService.get(tableName)
  }

  /** Check if a model is handled locally (not by a remote service) */
  static isLocalModel(tableName: string): boolean {
    return !this.modelToService.has(tableName)
  }

  /** Get a service entry by code */
  static getService(code: string): ServiceEntry | undefined {
    return this.services.get(code)
  }

  /** Get all registered services */
  static getAllServices(): Map<string, ServiceEntry> {
    return this.services
  }

  /** Get the base URL for a service that owns a model */
  static getBaseUrlForModel(tableName: string): string | undefined {
    const code = this.modelToService.get(tableName)
    if (!code) return undefined
    return this.services.get(code)?.manifest.baseUrl
  }

  /** Check health of a single service */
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
      entry.lastHealthCheck = new Date()
      return healthy
    } catch {
      entry.status = 'unhealthy'
      entry.lastHealthCheck = new Date()
      return false
    }
  }

  /** Run health checks on all registered services */
  static async checkAllHealth(): Promise<void> {
    const checks = Array.from(this.services.keys()).map(code => this.checkHealth(code))
    await Promise.allSettled(checks)
  }

  /** Start periodic health checking (default 30s) */
  static startHealthChecks(intervalMs = 30_000): void {
    if (this.healthCheckInterval) return

    this.healthCheckInterval = setInterval(async () => {
      await this.checkAllHealth()
    }, intervalMs)

    // Run immediately
    this.checkAllHealth().catch(() => {})
  }

  /** Stop periodic health checking */
  static stopHealthChecks(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval)
      this.healthCheckInterval = null
    }
  }

  /** Get summary for API/dashboard */
  static getSummary(): Array<{
    code: string
    name: string
    language: string
    baseUrl: string
    status: string
    models: string[]
    registeredAt: Date
    lastHealthCheck?: Date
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

  /** Reset (for testing) */
  static reset(): void {
    this.stopHealthChecks()
    this.services.clear()
    this.modelToService.clear()
  }
}
