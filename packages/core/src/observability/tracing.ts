/**
 * OpenTelemetry tracing — distributed tracing across every Buildlish
 * service. Each gateway, microservice, and Saga emits W3C-compatible
 * spans that can be exported to any OTLP-compatible backend (Jaeger,
 * Grafana Tempo, Honeycomb, Datadog, New Relic, Lightstep, etc.).
 *
 * Initialization is opt-in. Call `initTracing()` once at the very top
 * of your service entry point (before any other imports trigger HTTP
 * or DB clients) so the auto-instrumentations can patch them.
 *
 *   import { initTracing } from '@buildlish/core'
 *   initTracing({ serviceName: 'crm-service', otlpEndpoint: process.env.OTEL_OTLP_ENDPOINT })
 *   // ... rest of your imports
 *
 * If `otlpEndpoint` is omitted (and `OTEL_EXPORTER_OTLP_ENDPOINT` env var
 * isn't set), the SDK ships a no-op exporter and the service runs
 * normally without sending data — useful for tests and local-only runs.
 */
import { NodeSDK } from '@opentelemetry/sdk-node'
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http'
import { getNodeAutoInstrumentations } from '@opentelemetry/auto-instrumentations-node'
import { resourceFromAttributes } from '@opentelemetry/resources'
import {
  ATTR_SERVICE_NAME,
  ATTR_SERVICE_VERSION,
} from '@opentelemetry/semantic-conventions'
import {
  trace,
  context,
  propagation,
  SpanStatusCode,
  type Tracer,
  type Span,
  type SpanOptions,
} from '@opentelemetry/api'

export interface InitTracingOptions {
  /** Logical name of this service (e.g. 'gateway', 'crm', 'inventory') */
  serviceName: string
  /** Service version — defaults to package.json or "0.0.0" */
  serviceVersion?: string
  /**
   * OTLP HTTP endpoint for trace export (e.g. http://localhost:4318/v1/traces).
   * If omitted, falls back to OTEL_EXPORTER_OTLP_ENDPOINT env var.
   * If neither is set, tracing initializes but exports nothing (no-op).
   */
  otlpEndpoint?: string
  /**
   * Extra resource attributes attached to every span
   * (deployment.environment, host.name, etc.)
   */
  attributes?: Record<string, string | number | boolean>
  /**
   * Disable specific auto-instrumentations by package name.
   * Common: '@opentelemetry/instrumentation-fs' (very noisy) is disabled by default.
   */
  disabledInstrumentations?: string[]
}

let sdk: NodeSDK | null = null
let initialized = false

/**
 * Initialize the OpenTelemetry SDK. Idempotent — subsequent calls
 * after the first are no-ops.
 */
export function initTracing(options: InitTracingOptions): void {
  if (initialized) return
  initialized = true

  const endpoint =
    options.otlpEndpoint ||
    process.env.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT ||
    process.env.OTEL_EXPORTER_OTLP_ENDPOINT

  // If no endpoint is configured we still want the API to work (so app
  // code can create spans without crashing), but we don't ship a real
  // exporter. The SDK's default no-op behavior handles this.
  const exporter = endpoint
    ? new OTLPTraceExporter({
        url: endpoint.endsWith('/v1/traces') ? endpoint : `${endpoint}/v1/traces`,
      })
    : undefined

  const disabledSet = new Set([
    '@opentelemetry/instrumentation-fs',
    ...(options.disabledInstrumentations || []),
  ])

  sdk = new NodeSDK({
    resource: resourceFromAttributes({
      [ATTR_SERVICE_NAME]: options.serviceName,
      [ATTR_SERVICE_VERSION]: options.serviceVersion || process.env.npm_package_version || '0.0.0',
      ...(options.attributes || {}),
    }),
    ...(exporter ? { traceExporter: exporter } : {}),
    instrumentations: [
      getNodeAutoInstrumentations({
        // Auto-instruments Express, http(s), pg, ioredis, fetch, etc.
        // Disable specific ones via options.disabledInstrumentations.
        ...Object.fromEntries(
          Array.from(disabledSet).map((name) => [name, { enabled: false }]),
        ),
      }),
    ],
  })

  try {
    sdk.start()
  } catch (err) {
    // Don't crash the service if tracing fails to start
    console.warn('[tracing] OpenTelemetry init failed:', (err as Error).message)
  }

  // Graceful shutdown so in-flight spans get flushed
  const shutdown = async () => {
    try { await sdk?.shutdown() } catch {}
  }
  process.on('SIGTERM', shutdown)
  process.on('SIGINT', shutdown)
}

/** Get the buildlish tracer (single named tracer for app code) */
export function getTracer(name = 'buildlish'): Tracer {
  return trace.getTracer(name)
}

/**
 * Wrap an async function in a span. The span auto-closes when the
 * function resolves; errors are recorded and the span status set to ERROR.
 */
export async function withSpan<T>(
  name: string,
  fn: (span: Span) => Promise<T>,
  options?: SpanOptions,
): Promise<T> {
  const tracer = getTracer()
  return tracer.startActiveSpan(name, options ?? {}, async (span) => {
    try {
      const result = await fn(span)
      span.setStatus({ code: SpanStatusCode.OK })
      return result
    } catch (err: any) {
      span.recordException(err)
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message })
      throw err
    } finally {
      span.end()
    }
  })
}

/**
 * Inject the current OpenTelemetry context into an outbound HTTP header
 * map. Always uses W3C Trace Context (traceparent / tracestate).
 *
 *   const headers = { 'content-type': 'application/json' }
 *   injectTraceContext(headers)
 *   await fetch(url, { headers })
 */
export function injectTraceContext(headers: Record<string, string>): void {
  propagation.inject(context.active(), headers)
}

/**
 * Extract upstream trace context from an inbound HTTP header map and
 * run `fn` inside it. Use in middleware so downstream code (handlers,
 * model methods, sagas) automatically becomes a child span of the
 * caller's trace.
 *
 *   app.use((req, res, next) => {
 *     extractTraceContext(req.headers as Record<string, string>, () => next())
 *   })
 */
export function extractTraceContext<T>(
  headers: Record<string, string | string[] | undefined>,
  fn: () => T,
): T {
  // OTel's propagator expects string-only header values; normalize.
  const normalized: Record<string, string> = {}
  for (const [k, v] of Object.entries(headers)) {
    if (typeof v === 'string') normalized[k.toLowerCase()] = v
    else if (Array.isArray(v) && v[0]) normalized[k.toLowerCase()] = v[0]
  }
  const ctx = propagation.extract(context.active(), normalized)
  return context.with(ctx, fn)
}

/**
 * Return the active W3C `traceparent` header value, or undefined when
 * no span is active. Useful for logging and for handing the trace id
 * to systems outside OTel (e.g. surfacing it in error responses).
 */
export function getActiveTraceparent(): string | undefined {
  const carrier: Record<string, string> = {}
  propagation.inject(context.active(), carrier)
  return carrier.traceparent
}

/** Return the active trace id (32-char hex) or undefined */
export function getActiveTraceId(): string | undefined {
  const span = trace.getActiveSpan()
  return span?.spanContext().traceId
}

/** Re-export the public OTel API surface app code is likely to need */
export {
  trace,
  context,
  propagation,
  SpanStatusCode,
  type Tracer,
  type Span,
}
