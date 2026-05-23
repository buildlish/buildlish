import { eventBus, EventPayload } from '../events'
import { queueManager } from '../queue'
import { logger } from '../logger'
import { getActiveTraceparent } from '../observability'
import { sendWebhook } from './WebhookSender'
import type {
  InitWebhooksOptions,
  WebhookDeliveryJob,
  WebhookDeliveryAttempt,
  WebhookEvent,
  WebhookSubscriptionResolver,
  WebhookDeliveryRecorder,
} from './types'

const DEFAULT_QUEUE = 'webhook-deliveries'
const DEFAULT_CONCURRENCY = 10
const DEFAULT_MAX_ATTEMPTS = 5
const DEFAULT_TIMEOUT_MS = 10_000

interface DispatcherState {
  resolver: WebhookSubscriptionResolver
  recorder: WebhookDeliveryRecorder
  queueName: string
  unsubscribe: () => void
}

let state: DispatcherState | null = null

/**
 * Boot the outbound webhook engine.
 *
 *   - Subscribes to every event published on `eventBus`.
 *   - For each matching `WebhookSubscriptionRecord`, enqueues a delivery job.
 *   - A BullMQ worker processes jobs with exponential backoff. Each attempt
 *     is persisted via `recordDelivery`. Once `maxAttempts` is exhausted the
 *     delivery is marked `dead_letter`.
 *
 * Idempotent: calling twice is a no-op.
 */
export function initWebhooks(options: InitWebhooksOptions): void {
  if (state) {
    logger.warn('[webhooks] initWebhooks called twice — ignoring')
    return
  }

  const queueName = options.queueName || DEFAULT_QUEUE
  const concurrency = options.concurrency ?? DEFAULT_CONCURRENCY

  const queue = queueManager.createQueue<WebhookDeliveryJob>({
    name: queueName,
    defaultJobOptions: {
      // Per-job overrides via opts.attempts; this is the absolute fallback.
      attempts: DEFAULT_MAX_ATTEMPTS,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: { count: 1_000 },
      removeOnFail: { count: 5_000 },
    },
  })

  // Worker reads each job, performs one HTTP POST attempt, records the
  // outcome, and throws to trigger BullMQ's backoff if the response is
  // a transient failure.
  queueManager.createWorker<WebhookDeliveryJob>(
    queueName,
    async (job) => {
      const data = job.data
      const attemptNumber = (job.attemptsMade ?? 0) + 1
      const result = await sendWebhook(data)

      const isClientError = typeof result.httpStatus === 'number' && result.httpStatus >= 400 && result.httpStatus < 500 && result.httpStatus !== 408 && result.httpStatus !== 429
      const willRetry = !result.ok && !isClientError && attemptNumber < data.maxAttempts

      const attempt: WebhookDeliveryAttempt = {
        subscriptionId: data.subscriptionId,
        tenantId: data.tenantId,
        event: data.event,
        url: data.url,
        attempt: attemptNumber,
        status: result.ok ? 'success' : willRetry ? 'pending' : 'dead_letter',
        httpStatus: result.httpStatus,
        responseBody: result.responseBody,
        errorMessage: result.errorMessage,
        requestBody: result.body,
        signature: result.signature,
        durationMs: result.durationMs,
        deliveredAt: new Date(),
      }

      try {
        await options.recordDelivery(attempt)
      } catch (err) {
        logger.error('[webhooks] recordDelivery failed', err)
      }

      if (!result.ok) {
        // 4xx (except 408/429) is a permanent client error — don't waste retries.
        if (isClientError) return
        throw new Error(
          `webhook delivery failed (${result.httpStatus ?? 'no response'}): ${result.errorMessage || result.responseBody || ''}`,
        )
      }
    },
    concurrency,
  )

  const handler = async (payload: EventPayload & { event?: string }) => {
    // We subscribe to the `*` channel which is emitted with the event name attached.
    const eventName = payload.event
    if (!eventName) return
    if (options.events && options.events.length > 0 && !options.events.includes(eventName)) return
    if (!payload.tenantId) return

    const event: WebhookEvent = {
      event: eventName,
      tenantId: payload.tenantId,
      userId: payload.userId,
      timestamp: payload.timestamp,
      data: payload.data,
    }

    let subs
    try {
      subs = await options.resolveSubscriptions(event)
    } catch (err) {
      logger.error('[webhooks] resolveSubscriptions failed', err)
      return
    }
    if (!subs || subs.length === 0) return

    const traceparent = getActiveTraceparent()

    for (const sub of subs) {
      if (!sub.active) continue
      const maxAttempts = sub.maxAttempts ?? DEFAULT_MAX_ATTEMPTS
      const job: WebhookDeliveryJob = {
        subscriptionId: sub.id,
        tenantId: sub.tenantId,
        event: event.event,
        payload: event.data,
        eventTimestamp: event.timestamp.toISOString(),
        url: sub.url,
        secret: sub.secret,
        headers: sub.headers,
        maxAttempts,
        timeoutMs: sub.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        traceparent,
      }

      try {
        await queue.add(`deliver:${event.event}`, job, {
          attempts: maxAttempts,
          backoff: { type: 'exponential', delay: 5_000 },
        })
      } catch (err) {
        logger.error('[webhooks] enqueue failed', err)
      }
    }
  }

  // EventBus.publish() re-emits every event on `*` with the original
  // event name on the payload. That's the only place to get a generic
  // firehose with the event name attached.
  eventBus.on('*', handler)

  state = {
    resolver: options.resolveSubscriptions,
    recorder: options.recordDelivery,
    queueName,
    unsubscribe: () => eventBus.off('*', handler),
  }

  logger.info(`[webhooks] dispatcher ready (queue=${queueName}, concurrency=${concurrency})`)
}

/** Stop dispatching new events. The queue worker continues to drain in-flight jobs. */
export function shutdownWebhooks(): void {
  if (!state) return
  state.unsubscribe()
  state = null
  logger.info('[webhooks] dispatcher stopped')
}

export function isWebhooksInitialized(): boolean {
  return state !== null
}
