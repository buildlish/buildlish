# Buildlish Observability

Metrics + telemetry stack: the app exposes **Prometheus** metrics, scraped by
Prometheus and visualized in **Grafana**.

## Quick start

```bash
# 1. Run the app (exposes /metrics on :3000)
pnpm dev            # or however you start the gateway

# 2. Bring up Prometheus + Grafana
cd observability
docker compose up -d
```

- **App metrics:**  http://localhost:3000/metrics
- **Prometheus:**   http://localhost:9090
- **Grafana:**      http://localhost:3001  (admin / admin) → dashboard **Buildlish → Overview**

If the gateway runs on a different host/port, edit the target in
[`prometheus.yml`](./prometheus.yml).

## What's exposed (prom-client, prefix `buildlish_`)

**Runtime** — wired automatically by the HTTP middleware + prom-client defaults:
- `buildlish_http_requests_total{method,route,status}`
- `buildlish_http_request_duration_seconds_bucket{method,route,le}` (histogram → real p50/p95/p99)
- `buildlish_http_requests_in_flight`
- Default Node metrics: GC, event-loop lag, heap, CPU, open FDs…

**Business / product telemetry** — `BusinessMetrics` (`@buildlish/core`):
- `buildlish_apps_built_total{template,status}`
- `buildlish_app_build_duration_seconds` (sentence → working app)
- `buildlish_llm_tokens_total{provider,model,type}` — wired in `LLMProviderRegistry.complete()`
- `buildlish_llm_cost_usd_total{provider,model}`
- `buildlish_active_tenants`
- `buildlish_auth_events_total{event,status}`
- `buildlish_app_edits_total{status}`

## Instrumenting more

```ts
import { BusinessMetrics } from '@buildlish/core'

BusinessMetrics.recordAppBuilt('crm', 'success')
BusinessMetrics.observeBuildDuration(4.7, 'crm')   // seconds
BusinessMetrics.recordAuthEvent('login', 'success')
BusinessMetrics.setActiveTenants(await countActiveTenants())
```

Already wired: **LLM token usage** (every `LLMProviderRegistry.complete()` call).
Still to wire when you want them lit up: app-build events in the AI build engine,
auth events in `AuthService`, and a periodic `setActiveTenants` job.

## Cardinality rule

Never label a metric with an unbounded value (tenant id, user id, raw URL). The
HTTP middleware already collapses ids in routes to `:id` via `normalizeRoute`.
Per-tenant counts belong in the database, not Prometheus.

## Logs

Structured JSON logging is handled separately by the `winston` logger in
`@buildlish/core` (with `requestId` / `tenantId` / `traceId` request context).
To centralize logs, ship stdout JSON to Loki/ELK and correlate with metrics via
the shared `traceId`. (Loki container can be added to the compose file later.)
