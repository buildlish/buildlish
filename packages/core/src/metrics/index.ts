import type { Request, Response, NextFunction } from 'express'

/**
 * Lightweight Prometheus-compatible metrics collector.
 *
 * No external dependency — outputs text/plain in Prometheus exposition format.
 * For production at scale, replace with prom-client for histograms/summaries.
 *
 * Tracks:
 *   - http_requests_total{method, path, status} — counter
 *   - http_request_duration_seconds{method, path} — summary (avg, p50, p95, p99)
 *   - http_requests_in_flight — gauge
 *   - process_uptime_seconds — gauge
 *   - nodejs_heap_used_bytes — gauge
 *
 * Usage:
 *   app.use(metricsMiddleware())
 *   app.get('/metrics', metricsEndpoint)
 */

// ── Storage ──────────────────────────────────────────────────────────

interface RequestMetric {
  method: string
  path: string
  status: number
  durationMs: number
}

const counters = new Map<string, number>()
const durations = new Map<string, number[]>()
let inFlight = 0
const MAX_DURATION_SAMPLES = 1000 // rolling window per route

function normalizePath(path: string): string {
  // Collapse UUIDs and numeric IDs to :id
  return path
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
    .replace(/\/\d+/g, '/:id')
    // Collapse query strings
    .split('?')[0]!
    // Limit cardinality: only keep first 3 segments
    .split('/').slice(0, 4).join('/')
}

function recordRequest(metric: RequestMetric): void {
  const { method, path, status, durationMs } = metric
  const normalized = normalizePath(path)

  // Counter
  const counterKey = `${method}|${normalized}|${status}`
  counters.set(counterKey, (counters.get(counterKey) || 0) + 1)

  // Duration samples (rolling window)
  const durationKey = `${method}|${normalized}`
  let samples = durations.get(durationKey)
  if (!samples) {
    samples = []
    durations.set(durationKey, samples)
  }
  samples.push(durationMs)
  if (samples.length > MAX_DURATION_SAMPLES) {
    samples.splice(0, samples.length - MAX_DURATION_SAMPLES)
  }
}

// ── Middleware ────────────────────────────────────────────────────────

export function metricsMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip metrics endpoint itself to avoid recursion
    if (req.path === '/metrics') return next()

    const start = process.hrtime.bigint()
    inFlight++

    const onFinish = () => {
      inFlight--
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6

      recordRequest({
        method: req.method,
        path: req.originalUrl || req.path,
        status: res.statusCode,
        durationMs,
      })

      res.removeListener('finish', onFinish)
      res.removeListener('close', onFinish)
    }

    res.on('finish', onFinish)
    res.on('close', onFinish)
    next()
  }
}

// ── Prometheus Endpoint ──────────────────────────────────────────────

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0
  const idx = Math.ceil(sorted.length * p) - 1
  return sorted[Math.max(0, idx)] ?? 0
}

export function metricsEndpoint(_req: Request, res: Response): void {
  const lines: string[] = []

  // http_requests_total
  lines.push('# HELP http_requests_total Total HTTP requests')
  lines.push('# TYPE http_requests_total counter')
  for (const [key, count] of counters.entries()) {
    const [method, path, status] = key.split('|')
    lines.push(`http_requests_total{method="${method}",path="${path}",status="${status}"} ${count}`)
  }

  // http_request_duration_seconds (quantiles)
  lines.push('# HELP http_request_duration_seconds HTTP request latency in seconds')
  lines.push('# TYPE http_request_duration_seconds summary')
  for (const [key, samples] of durations.entries()) {
    const [method, path] = key.split('|')
    const sorted = [...samples].sort((a, b) => a - b)
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length / 1000
    const p50 = percentile(sorted, 0.5) / 1000
    const p95 = percentile(sorted, 0.95) / 1000
    const p99 = percentile(sorted, 0.99) / 1000
    const label = `method="${method}",path="${path}"`
    lines.push(`http_request_duration_seconds{${label},quantile="0.5"} ${p50.toFixed(4)}`)
    lines.push(`http_request_duration_seconds{${label},quantile="0.95"} ${p95.toFixed(4)}`)
    lines.push(`http_request_duration_seconds{${label},quantile="0.99"} ${p99.toFixed(4)}`)
    lines.push(`http_request_duration_seconds_sum{${label}} ${(avg * sorted.length).toFixed(4)}`)
    lines.push(`http_request_duration_seconds_count{${label}} ${sorted.length}`)
  }

  // http_requests_in_flight
  lines.push('# HELP http_requests_in_flight Current in-flight HTTP requests')
  lines.push('# TYPE http_requests_in_flight gauge')
  lines.push(`http_requests_in_flight ${inFlight}`)

  // process_uptime_seconds
  lines.push('# HELP process_uptime_seconds Process uptime in seconds')
  lines.push('# TYPE process_uptime_seconds gauge')
  lines.push(`process_uptime_seconds ${Math.floor(process.uptime())}`)

  // nodejs_heap_used_bytes
  const mem = process.memoryUsage()
  lines.push('# HELP nodejs_heap_used_bytes Node.js heap used in bytes')
  lines.push('# TYPE nodejs_heap_used_bytes gauge')
  lines.push(`nodejs_heap_used_bytes ${mem.heapUsed}`)

  lines.push('# HELP nodejs_heap_total_bytes Node.js heap total in bytes')
  lines.push('# TYPE nodejs_heap_total_bytes gauge')
  lines.push(`nodejs_heap_total_bytes ${mem.heapTotal}`)

  lines.push('# HELP nodejs_rss_bytes Node.js RSS in bytes')
  lines.push('# TYPE nodejs_rss_bytes gauge')
  lines.push(`nodejs_rss_bytes ${mem.rss}`)

  res.setHeader('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  res.send(lines.join('\n') + '\n')
}
