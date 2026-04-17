import { eventBus, logger, db } from '@buildlish/core'
import { createHmac } from 'crypto'

interface WebhookRecord {
  id: string
  name: string
  url: string
  events: string[]
  secret?: string
  headers?: Record<string, string>
  isActive: boolean
  maxRetries: number
  retryDelay: number
  timeoutMs: number
  domain?: any
  successCount: number
  failCount: number
}

interface DeliveryRecord {
  id: string
  webhookId: string
  event: string
  requestUrl: string
  requestBody: any
  status: string
  attempt: number
}

/**
 * WebhookService — bridges EventBus events to outbound HTTP webhook deliveries.
 *
 * Subscribes to the EventBus wildcard ("*") and for each event:
 * 1. Queries active webhooks whose event patterns match
 * 2. Creates a webhook_deliveries record
 * 3. Dispatches the HTTP request asynchronously
 * 4. Logs the response and updates stats
 *
 * No dependency on QueueProcessor — we handle delivery directly with
 * built-in retry logic to keep the webhook system self-contained.
 */
export class WebhookService {
  private static started = false
  private static unsubscribe: (() => void) | null = null
  // Cache active webhooks for 60s to avoid querying on every event
  private static webhookCache: WebhookRecord[] | null = null
  private static cacheExpiry = 0
  private static readonly CACHE_TTL = 60_000

  /**
   * Start listening to all events and dispatching webhooks.
   */
  static start(): void {
    if (this.started) return

    this.unsubscribe = eventBus.subscribe('*', async (payload) => {
      try {
        const eventName = (payload.data as any)?.event
        if (!eventName) return

        // Don't recurse on our own tables
        if (eventName.startsWith('webhooks:') || eventName.startsWith('webhook_deliveries:')) return

        await this.handleEvent(eventName, payload)
      } catch (err) {
        logger.error('WebhookService event handler error:', err)
      }
    })

    this.started = true
    logger.info('WebhookService started — listening for events')
  }

  static stop(): void {
    if (this.unsubscribe) {
      this.unsubscribe()
      this.unsubscribe = null
    }
    this.started = false
    this.webhookCache = null
    logger.info('WebhookService stopped')
  }

  /**
   * Invalidate the webhook cache (called when webhooks are created/updated/deleted).
   */
  static invalidateCache(): void {
    this.webhookCache = null
    this.cacheExpiry = 0
  }

  /**
   * Handle an event — find matching webhooks and dispatch.
   */
  private static async handleEvent(
    eventName: string,
    payload: any
  ): Promise<void> {
    const webhooks = await this.getActiveWebhooks()
    const matching = webhooks.filter(wh => this.matchesEvent(wh.events, eventName))

    if (matching.length === 0) return

    logger.debug(`WebhookService: event "${eventName}" matched ${matching.length} webhook(s)`)

    // Dispatch all matching webhooks concurrently
    await Promise.allSettled(
      matching.map(wh => this.dispatchWebhook(wh, eventName, payload))
    )
  }

  /**
   * Check if an event name matches any of the webhook's event patterns.
   * Supports glob patterns: "*" matches all, "users:*" matches all user events,
   * "*:created" matches all create events.
   */
  private static matchesEvent(patterns: string[], eventName: string): boolean {
    for (const pattern of patterns) {
      if (pattern === '*') return true

      if (pattern.includes('*')) {
        // Convert glob to regex: "users:*" → /^users:.*$/
        const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$')
        if (regex.test(eventName)) return true
      } else {
        if (pattern === eventName) return true
      }
    }
    return false
  }

  /**
   * Dispatch a single webhook: create delivery record, send HTTP, log result.
   */
  private static async dispatchWebhook(
    webhook: WebhookRecord,
    eventName: string,
    payload: any
  ): Promise<void> {
    const body = {
      event: eventName,
      timestamp: new Date().toISOString(),
      data: payload.data?.data ?? payload.data,
      metadata: {
        webhookId: webhook.id,
        tenantId: payload.tenantId,
        userId: payload.userId,
      },
    }

    // Build headers
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': 'Buildlish-ERP-Webhook/1.0',
      'x-webhook-event': eventName,
      'x-webhook-id': webhook.id,
      'x-webhook-timestamp': body.timestamp,
      ...(webhook.headers || {}),
    }

    // HMAC-SHA256 signature
    if (webhook.secret) {
      const signature = this.sign(JSON.stringify(body), webhook.secret)
      headers['x-webhook-signature'] = `sha256=${signature}`
    }

    // Create delivery record
    let deliveryId: string | null = null
    try {
      const result = await db.getOne<any>(
        `INSERT INTO webhook_deliveries (id, webhookid, event, requesturl, requestheaders, requestbody, status, attempt, created_at, updated_at)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, 'pending', 1, NOW(), NOW())
         RETURNING id`,
        [webhook.id, eventName, webhook.url, JSON.stringify(headers), JSON.stringify(body)]
      )
      deliveryId = result?.id
    } catch (err) {
      logger.error(`WebhookService: failed to create delivery record for webhook ${webhook.id}:`, err)
      return
    }

    // Send HTTP request
    await this.executeDelivery(webhook, deliveryId!, headers, body)
  }

  /**
   * Execute the actual HTTP delivery and update the record.
   */
  private static async executeDelivery(
    webhook: WebhookRecord,
    deliveryId: string,
    headers: Record<string, string>,
    body: any,
    attempt = 1
  ): Promise<void> {
    const startTime = Date.now()

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), webhook.timeoutMs || 30000)

      const res = await fetch(webhook.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      })

      clearTimeout(timeout)

      const duration = Date.now() - startTime
      const responseBody = await res.text().catch(() => '')
      const success = res.ok

      // Update delivery record
      await db.execute(
        `UPDATE webhook_deliveries
         SET status = $1, responsestatus = $2, responseheaders = $3, responsebody = $4,
             duration = $5, error = NULL, attempt = $6, updated_at = NOW()
         WHERE id = $7`,
        [
          success ? 'success' : 'failed',
          res.status,
          JSON.stringify(Object.fromEntries(res.headers.entries())),
          responseBody.substring(0, 10000),  // Limit stored response
          duration,
          attempt,
          deliveryId,
        ]
      )

      // Update webhook stats
      await db.execute(
        `UPDATE webhooks
         SET lasttriggeredat = NOW(), laststatus = $1,
             ${success ? 'successcount = successcount + 1' : 'failcount = failcount + 1'},
             updated_at = NOW()
         WHERE id = $2`,
        [res.status, webhook.id]
      )

      if (success) {
        logger.debug(`WebhookService: delivered "${body.event}" to ${webhook.url} (${res.status}, ${duration}ms)`)
      } else {
        logger.warn(`WebhookService: webhook ${webhook.url} returned ${res.status} for "${body.event}"`)

        // Retry if we have attempts left
        if (attempt < webhook.maxRetries) {
          this.scheduleRetry(webhook, deliveryId, headers, body, attempt + 1)
        }
      }
    } catch (err: any) {
      const duration = Date.now() - startTime
      const errorMsg = err.name === 'AbortError' ? 'Request timed out' : err.message

      await db.execute(
        `UPDATE webhook_deliveries
         SET status = 'failed', duration = $1, error = $2, attempt = $3, updated_at = NOW()
         WHERE id = $4`,
        [duration, errorMsg, attempt, deliveryId]
      )

      await db.execute(
        `UPDATE webhooks
         SET lasttriggeredat = NOW(), failcount = failcount + 1, updated_at = NOW()
         WHERE id = $1`,
        [webhook.id]
      )

      logger.warn(`WebhookService: delivery failed for ${webhook.url}: ${errorMsg}`)

      if (attempt < webhook.maxRetries) {
        this.scheduleRetry(webhook, deliveryId, headers, body, attempt + 1)
      }
    }
  }

  /**
   * Schedule a retry with exponential backoff.
   */
  private static scheduleRetry(
    webhook: WebhookRecord,
    deliveryId: string,
    headers: Record<string, string>,
    body: any,
    attempt: number
  ): void {
    const delay = webhook.retryDelay * Math.pow(2, attempt - 2)  // exponential backoff

    // Update delivery record with next retry time
    db.execute(
      `UPDATE webhook_deliveries SET nextretryat = NOW() + interval '${Math.floor(delay / 1000)} seconds' WHERE id = $1`,
      [deliveryId]
    ).catch(() => {})

    setTimeout(() => {
      this.executeDelivery(webhook, deliveryId, headers, body, attempt).catch(err =>
        logger.error(`WebhookService: retry ${attempt} failed for delivery ${deliveryId}:`, err)
      )
    }, delay)
  }

  /**
   * HMAC-SHA256 signature generation.
   */
  private static sign(payload: string, secret: string): string {
    return createHmac('sha256', secret).update(payload).digest('hex')
  }

  /**
   * Get active webhooks (cached for 60s).
   */
  private static async getActiveWebhooks(): Promise<WebhookRecord[]> {
    if (this.webhookCache && Date.now() < this.cacheExpiry) {
      return this.webhookCache
    }

    try {
      const result = await db.query(
        `SELECT id, name, url, events, secret, headers, isactive, maxretries, retrydelay, timeoutms,
                domain, successcount, failcount
         FROM webhooks
         WHERE isactive = true`,
        []
      )

      this.webhookCache = result.rows.map(row => ({
        id: row.id,
        name: row.name,
        url: row.url,
        events: row.events || [],
        secret: row.secret,
        headers: row.headers,
        isActive: row.isactive,
        maxRetries: row.maxretries || 3,
        retryDelay: row.retrydelay || 5000,
        timeoutMs: row.timeoutms || 30000,
        domain: row.domain,
        successCount: row.successcount || 0,
        failCount: row.failcount || 0,
      }))
      this.cacheExpiry = Date.now() + this.CACHE_TTL
    } catch {
      // Table may not exist yet during first boot
      this.webhookCache = []
      this.cacheExpiry = Date.now() + 5000  // Retry sooner
    }

    return this.webhookCache!
  }

  // ─── Public helpers ─────────────────────────────────────────

  /**
   * Send a test event to a specific webhook.
   */
  static async sendTestEvent(webhookId: string): Promise<void> {
    const result = await db.getOne<any>(
      'SELECT * FROM webhooks WHERE id = $1',
      [webhookId]
    )
    if (!result) throw new Error(`Webhook ${webhookId} not found`)

    const webhook: WebhookRecord = {
      id: result.id,
      name: result.name,
      url: result.url,
      events: result.events || [],
      secret: result.secret,
      headers: result.headers,
      isActive: result.isactive,
      maxRetries: 1,  // Don't retry test events
      retryDelay: 0,
      timeoutMs: result.timeoutms || 30000,
      domain: result.domain,
      successCount: result.successcount || 0,
      failCount: result.failcount || 0,
    }

    const testPayload = {
      data: {
        event: 'webhook:test',
        data: {
          message: 'This is a test webhook delivery from Buildlish',
          webhookId: webhook.id,
          webhookName: webhook.name,
          timestamp: new Date().toISOString(),
        },
      },
      tenantId: null,
      userId: null,
    }

    await this.dispatchWebhook(webhook, 'webhook:test', testPayload)
  }

  /**
   * Retry a failed delivery.
   */
  static async retryDelivery(delivery: DeliveryRecord): Promise<void> {
    const result = await db.getOne<any>(
      'SELECT * FROM webhooks WHERE id = $1',
      [delivery.webhookId]
    )
    if (!result) throw new Error(`Webhook ${delivery.webhookId} not found`)

    const webhook: WebhookRecord = {
      id: result.id,
      name: result.name,
      url: result.url,
      events: result.events || [],
      secret: result.secret,
      headers: result.headers,
      isActive: result.isactive,
      maxRetries: result.maxretries || 3,
      retryDelay: result.retrydelay || 5000,
      timeoutMs: result.timeoutms || 30000,
      domain: result.domain,
      successCount: result.successcount || 0,
      failCount: result.failcount || 0,
    }

    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'user-agent': 'Buildlish-ERP-Webhook/1.0',
      'x-webhook-event': delivery.event,
      'x-webhook-id': webhook.id,
      'x-webhook-timestamp': new Date().toISOString(),
      ...(webhook.headers || {}),
    }

    const body = delivery.requestBody || { event: delivery.event, data: {}, metadata: {} }

    if (webhook.secret) {
      const signature = this.sign(JSON.stringify(body), webhook.secret)
      headers['x-webhook-signature'] = `sha256=${signature}`
    }

    // Reset delivery status
    await db.execute(
      `UPDATE webhook_deliveries SET status = 'pending', error = NULL, updated_at = NOW() WHERE id = $1`,
      [delivery.id]
    )

    await this.executeDelivery(webhook, delivery.id, headers, body, delivery.attempt + 1)
  }
}
