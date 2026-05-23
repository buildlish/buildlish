import { signPayload } from './signer'
import { injectTraceContext } from '../observability'
import type { WebhookDeliveryJob } from './types'

export interface WebhookSendResult {
  ok: boolean
  httpStatus?: number
  responseBody?: string
  errorMessage?: string
  signature: string
  body: string
  durationMs: number
}

const USER_AGENT = 'Buildlish-Webhooks/1.0'

/**
 * One HTTP POST. Retry/backoff are the queue's responsibility — this
 * function returns the result of a single attempt.
 *
 * Returns `ok: false` for both transport errors and non-2xx responses
 * so the caller can decide whether to retry based on httpStatus.
 */
export async function sendWebhook(job: WebhookDeliveryJob): Promise<WebhookSendResult> {
  const body = JSON.stringify({
    event: job.event,
    tenantId: job.tenantId,
    timestamp: job.eventTimestamp,
    data: job.payload,
  })

  const signed = signPayload(body, job.secret)

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'User-Agent': USER_AGENT,
    'X-Webhook-Event': job.event,
    'X-Webhook-Tenant': job.tenantId,
    'X-Webhook-Signature': signed.header,
    ...(job.headers || {}),
  }

  // Hand the upstream W3C trace to the receiver so their spans link to ours.
  injectTraceContext(headers)
  if (job.traceparent && !headers.traceparent) headers.traceparent = job.traceparent

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), job.timeoutMs)
  const startedAt = Date.now()

  try {
    const res = await fetch(job.url, {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    })

    const responseBody = await res.text().catch(() => '')
    const durationMs = Date.now() - startedAt

    return {
      ok: res.ok,
      httpStatus: res.status,
      responseBody: responseBody.slice(0, 2000),
      signature: signed.signature,
      body,
      durationMs,
    }
  } catch (err: any) {
    return {
      ok: false,
      errorMessage: err?.name === 'AbortError' ? `timeout after ${job.timeoutMs}ms` : (err?.message || String(err)),
      signature: signed.signature,
      body,
      durationMs: Date.now() - startedAt,
    }
  } finally {
    clearTimeout(timer)
  }
}
