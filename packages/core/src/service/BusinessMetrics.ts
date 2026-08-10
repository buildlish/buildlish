/**
 * BusinessMetrics — Buildlish product telemetry.
 *
 * These are the metrics that describe the *product*, not the runtime:
 * how many apps got built, how long "sentence → working app" took, how
 * many LLM tokens/dollars each build burned, how many tenants are live.
 * They're the quantitative backbone of the story on the marketing site
 * ("14 apps built in the last hour", "4.7 min average sentence-to-app")
 * and exactly what an investor or on-call engineer wants on a dashboard.
 *
 * All series register on the SAME prom-client registry the runtime
 * metrics use (via getMetrics()), so they expose at the one `/metrics`
 * endpoint Prometheus scrapes — no second exporter.
 *
 * CARDINALITY: keep label *values* bounded. `tenant` is intentionally
 * NOT a label on counters (a label per tenant explodes series count);
 * use `template`/`provider`/`model`/`status` — all low-cardinality.
 * Per-tenant counts belong in the database, not in Prometheus.
 */
import { getMetrics } from "./MetricsCollector";

// Buckets tuned for an interactive build: sub-second to a couple of
// minutes. Matches the product promise ("in the time it takes to drink
// a coffee") so the histogram resolves the range we actually care about.
const BUILD_DURATION_BUCKETS = [1, 5, 15, 30, 60, 120, 300, 600];

let initialized = false;

function m() {
  return getMetrics();
}

/**
 * Buildlish product/business metrics. Call the record* helpers from the
 * relevant services (AI build engine, auth, LLM provider registry).
 */
export const BusinessMetrics = {
  /** Idempotent — safe to call at boot and from tests. */
  init(): void {
    if (initialized) return;
    // Touch each series once so it appears in /metrics with a 0 value
    // before the first event (Prometheus prefers always-present series).
    m().getOrCreateCounter("apps_built_total", "Total apps built from a description", ["template", "status"]);
    m().getOrCreateHistogram(
      "app_build_duration_seconds",
      "Wall-clock from prompt submitted to working app",
      ["template"],
      BUILD_DURATION_BUCKETS,
    );
    m().getOrCreateCounter("llm_tokens_total", "LLM tokens consumed", ["provider", "model", "type"]);
    m().getOrCreateCounter("llm_cost_usd_total", "Estimated LLM spend in USD", ["provider", "model"]);
    m().getOrCreateCounter("llm_requests_total", "LLM API calls", ["provider", "model", "status"]);
    m().getOrCreateGauge("active_tenants", "Tenants active in the current window", []);
    m().getOrCreateCounter("auth_events_total", "Authentication events", ["event", "status"]);
    m().getOrCreateCounter("app_edits_total", "In-app edits applied via plain-English", ["status"]);
    initialized = true;
  },

  /** Record one app build. `template` groups the kind of app (crm,
   *  portal, dashboard…); `status` is 'success' | 'error'. */
  recordAppBuilt(template = "custom", status: "success" | "error" = "success"): void {
    this.init();
    m().getOrCreateCounter("apps_built_total", "Total apps built from a description", ["template", "status"])
      .inc({ template, status });
  },

  /** Observe a build's end-to-end duration (sentence → working app). */
  observeBuildDuration(seconds: number, template = "custom"): void {
    this.init();
    m().getOrCreateHistogram(
      "app_build_duration_seconds",
      "Wall-clock from prompt submitted to working app",
      ["template"],
      BUILD_DURATION_BUCKETS,
    ).observe({ template }, seconds);
  },

  /** Record LLM usage for one call: tokens (in+out), $ cost, and the
   *  call outcome. Drives both cost dashboards and unit-economics. */
  recordLlmUsage(opts: {
    provider: string;
    model: string;
    inputTokens?: number;
    outputTokens?: number;
    costUsd?: number;
    status?: "success" | "error";
  }): void {
    this.init();
    const { provider, model, inputTokens = 0, outputTokens = 0, costUsd = 0, status = "success" } = opts;
    const tokens = m().getOrCreateCounter("llm_tokens_total", "LLM tokens consumed", ["provider", "model", "type"]);
    if (inputTokens) tokens.inc({ provider, model, type: "input" }, inputTokens);
    if (outputTokens) tokens.inc({ provider, model, type: "output" }, outputTokens);
    if (costUsd) {
      m().getOrCreateCounter("llm_cost_usd_total", "Estimated LLM spend in USD", ["provider", "model"])
        .inc({ provider, model }, costUsd);
    }
    m().getOrCreateCounter("llm_requests_total", "LLM API calls", ["provider", "model", "status"])
      .inc({ provider, model, status });
  },

  /** Set the current active-tenant gauge (call from a periodic job). */
  setActiveTenants(count: number): void {
    this.init();
    m().getOrCreateGauge("active_tenants", "Tenants active in the current window", []).set(count);
  },

  /** Record an auth event, e.g. event='login', status='success'|'failure'. */
  recordAuthEvent(event: string, status: "success" | "failure" = "success"): void {
    this.init();
    m().getOrCreateCounter("auth_events_total", "Authentication events", ["event", "status"])
      .inc({ event, status });
  },

  /** Record a plain-English edit applied to an existing app. */
  recordAppEdit(status: "success" | "error" = "success"): void {
    this.init();
    m().getOrCreateCounter("app_edits_total", "In-app edits applied via plain-English", ["status"])
      .inc({ status });
  },
};
