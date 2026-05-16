/**
 * Observability — distributed tracing via OpenTelemetry.
 *
 * Public API:
 *   initTracing({ serviceName, otlpEndpoint })   one-time SDK init
 *   getTracer()                                  get the buildlish tracer
 *   withSpan(name, fn)                           wrap an async fn in a span
 *   injectTraceContext(headers)                  outgoing — for HTTP clients
 *   extractTraceContext(headers, fn)             incoming — for middleware
 *   getActiveTraceId() / getActiveTraceparent()  read current trace
 *
 * Pair with Prometheus metrics (separate module — packages/core/src/metrics).
 */
export {
  initTracing,
  getTracer,
  withSpan,
  injectTraceContext,
  extractTraceContext,
  getActiveTraceparent,
  getActiveTraceId,
  trace,
  context,
  propagation,
  SpanStatusCode,
  type Tracer,
  type Span,
  type InitTracingOptions,
} from './tracing'
