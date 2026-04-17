import { cache } from '../cache/redis'
import { logger } from '../logger'
import { randomUUID } from 'crypto'

/**
 * Cross-service Event Bus using Redis Streams.
 *
 * Enables loose coupling between modules. For example:
 *   - Sales module emits 'sales.order.confirmed'
 *   - Inventory module subscribes and deducts stock
 *   - Accounting module subscribes and creates a journal entry
 *
 * Each consumer group (service) independently tracks its position in the stream,
 * so events are delivered at-least-once per subscribing service.
 *
 * Usage:
 *   // Publish (from any module)
 *   await EventBus.emit('sales.order.confirmed', { orderId: '...', total: 500 })
 *
 *   // Subscribe (typically on service startup)
 *   EventBus.on('sales.order.confirmed', 'inventory', async (event) => {
 *     await deductStock(event.data.orderId)
 *   })
 */

export interface BusEvent {
  id: string           // Redis stream entry ID
  type: string         // e.g. 'sales.order.confirmed'
  data: Record<string, any>
  source: string       // service code that emitted it
  timestamp: string    // ISO 8601
  traceId?: string     // distributed tracing ID
}

type EventHandler = (event: BusEvent) => Promise<void>

const STREAM_PREFIX = 'buildlish:events:'

export class EventBus {
  private static handlers = new Map<string, { group: string; handler: EventHandler }[]>()
  private static running = false
  private static pollInterval: ReturnType<typeof setInterval> | null = null
  private static instanceId = randomUUID().slice(0, 8) // unique per process instance

  /**
   * Emit an event to a Redis Stream.
   * All subscribed consumer groups will receive it independently.
   */
  static async emit(
    type: string,
    data: Record<string, any>,
    options?: { source?: string; traceId?: string },
  ): Promise<string | null> {
    try {
      const client = cache.getClient()
      if (client.status !== 'ready') {
        logger.warn(`EventBus: Redis not ready, dropping event "${type}"`)
        return null
      }

      const streamKey = STREAM_PREFIX + type.split('.')[0] // Group by top-level domain: sales.*, crm.*, etc.
      const entryId = await client.xadd(
        streamKey,
        'MAXLEN', '~', '10000', // Cap stream at ~10k entries (auto-trimmed)
        '*',                     // Auto-generate ID
        'type', type,
        'data', JSON.stringify(data),
        'source', options?.source || 'gateway',
        'timestamp', new Date().toISOString(),
        'traceId', options?.traceId || '',
      )

      return entryId
    } catch (err: any) {
      logger.error(`EventBus: emit failed for "${type}": ${err.message}`)
      return null
    }
  }

  /**
   * Subscribe to events of a given type.
   *
   * @param type     Event type pattern (e.g. 'sales.order.confirmed')
   * @param group    Consumer group name (usually the service code, e.g. 'inventory')
   * @param handler  Async handler called for each event
   */
  static on(type: string, group: string, handler: EventHandler): void {
    const existing = this.handlers.get(type) || []
    existing.push({ group, handler })
    this.handlers.set(type, existing)

    // Ensure the consumer group exists
    this.ensureGroup(type, group).catch(() => {})
  }

  /** Start polling Redis Streams for new events. Call once on service startup. */
  static start(intervalMs = 1000): void {
    if (this.running) return
    this.running = true

    this.pollInterval = setInterval(() => this.poll(), intervalMs)
    logger.info(`EventBus: started (polling every ${intervalMs}ms)`)
  }

  /** Stop polling. */
  static stop(): void {
    this.running = false
    if (this.pollInterval) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
  }

  // ── Internals ──

  private static async ensureGroup(type: string, group: string): Promise<void> {
    try {
      const client = cache.getClient()
      if (client.status !== 'ready') return

      const streamKey = STREAM_PREFIX + type.split('.')[0]
      // Create group starting from now ('$') — only new events
      await client.xgroup('CREATE', streamKey, group, '$', 'MKSTREAM')
    } catch (err: any) {
      // "BUSYGROUP" means group already exists — that's fine
      if (!err.message?.includes('BUSYGROUP')) {
        logger.warn(`EventBus: could not create group "${group}" on "${type}": ${err.message}`)
      }
    }
  }

  private static async poll(): Promise<void> {
    const client = cache.getClient()
    if (client.status !== 'ready') return

    // Collect unique stream+group combos
    const streamGroups = new Map<string, { group: string; handlers: EventHandler[] }[]>()

    for (const [type, subs] of this.handlers.entries()) {
      const streamKey = STREAM_PREFIX + type.split('.')[0]

      const existing = streamGroups.get(streamKey) || []
      for (const sub of subs) {
        let entry = existing.find(e => e.group === sub.group)
        if (!entry) {
          entry = { group: sub.group, handlers: [] }
          existing.push(entry)
        }
        entry.handlers.push(sub.handler)
      }
      streamGroups.set(streamKey, existing)
    }

    // Read from each stream/group combo
    for (const [streamKey, groupEntries] of streamGroups.entries()) {
      for (const { group, handlers } of groupEntries) {
        try {
          const results = await client.xreadgroup(
            'GROUP', group, `${group}-${this.instanceId}`,
            'COUNT', '10',
            'BLOCK', '0',         // Non-blocking (0ms)
            'STREAMS', streamKey,
            '>',                  // Only undelivered entries
          ) as any

          if (!results) continue

          for (const [, entries] of results) {
            for (const [entryId, fields] of entries) {
              const event = this.parseStreamEntry(entryId, fields)
              if (!event) continue

              // Check if this event type matches the subscribed handlers
              for (const handler of handlers) {
                try {
                  await handler(event)
                } catch (err: any) {
                  logger.error(`EventBus: handler error for "${event.type}": ${err.message}`)
                }
              }

              // Acknowledge — event processed for this group
              await client.xack(streamKey, group, entryId)
            }
          }
        } catch (err: any) {
          // Stream or group might not exist yet
          if (!err.message?.includes('NOGROUP')) {
            logger.error(`EventBus: poll error on ${streamKey}/${group}: ${err.message}`)
          }
        }
      }
    }
  }

  private static parseStreamEntry(id: string, fields: string[]): BusEvent | null {
    try {
      const map: Record<string, string> = {}
      for (let i = 0; i < fields.length; i += 2) {
        const key = fields[i]
        if (key !== undefined) {
          map[key] = fields[i + 1] ?? ''
        }
      }
      return {
        id,
        type: map.type || '',
        data: map.data ? JSON.parse(map.data) : {},
        source: map.source || '',
        timestamp: map.timestamp || '',
        traceId: map.traceId || undefined,
      }
    } catch {
      return null
    }
  }
}
