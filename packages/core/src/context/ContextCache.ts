import { cache } from '../cache'
import { eventBus } from '../events'
import { logger } from '../logger'
import { ContextGraph } from './ContextGraph'

const CONTEXT_TTL = 60 // seconds
const CONTEXT_PREFIX = 'ctx:'

/**
 * ContextCache manages Redis-based caching and event-driven invalidation
 * for context data. When any model record changes, it invalidates the
 * context cache for that record AND all records that reference it.
 */
export class ContextCache {
  private static subscribed = false

  /**
   * Get cached context for a record.
   */
  static async get(tenantId: string, model: string, id: string): Promise<any | null> {
    try {
      const key = this.key(tenantId, model, id)
      const cached = await cache.get(key)
      return cached ? JSON.parse(cached as string) : null
    } catch {
      return null
    }
  }

  /**
   * Store context in cache.
   */
  static async set(tenantId: string, model: string, id: string, data: any): Promise<void> {
    try {
      const key = this.key(tenantId, model, id)
      await cache.set(key, JSON.stringify(data), CONTEXT_TTL)
    } catch {
      // Cache failure is non-fatal
    }
  }

  /**
   * Invalidate context cache for a specific record.
   */
  static async invalidate(tenantId: string, model: string, id: string): Promise<void> {
    try {
      const key = this.key(tenantId, model, id)
      await cache.del(key)
    } catch {
      // Non-fatal
    }
  }

  /**
   * Invalidate context for a record AND all records that reference it.
   * Uses the ContextGraph to walk reverse edges.
   */
  static async invalidateWithRelated(tenantId: string, model: string, id: string): Promise<void> {
    // Invalidate the record itself
    await this.invalidate(tenantId, model, id)

    // Invalidate all models that have inEdges to this model
    // We can't know which specific records reference this one without querying,
    // so we invalidate by pattern (all context for related model types)
    const inEdges = ContextGraph.getReferencedBy(model)
    for (const edge of inEdges) {
      try {
        // Pattern-based invalidation: remove all context for the referencing model
        const pattern = this.key(tenantId, edge.from, '*')
        const client = cache.getClient()
        if (client?.status === 'ready') {
          const keys = await client.keys(pattern)
          if (keys.length > 0) {
            await client.del(...keys)
          }
        }
      } catch {
        // Non-fatal
      }
    }
  }

  /**
   * Subscribe to model events for automatic cache invalidation.
   * Call once on server startup after EventBus is running.
   */
  static startInvalidation(): void {
    if (this.subscribed) return
    this.subscribed = true

    // Listen to all events and invalidate context on record changes
    eventBus.subscribe('*', async (payload) => {
      const eventData = payload.data as any
      if (!eventData?.event) return

      const event = eventData.event as string
      // Match patterns like "users:created", "crm_leads:updated", "companies:deleted"
      const match = event.match(/^(\w+):(created|updated|deleted)$/)
      if (!match) return

      const [, model, action] = match
      const tenantId = payload.tenantId || 'default'
      const recordId = eventData?.id || eventData?.data?.id

      if (recordId) {
        await this.invalidateWithRelated(tenantId, model, recordId)
      }
    })

    logger.info('ContextCache: event-driven invalidation started')
  }

  private static key(tenantId: string, model: string, id: string): string {
    return `${CONTEXT_PREFIX}${tenantId}:${model}:${id}`
  }
}
