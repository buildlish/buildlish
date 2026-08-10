import {
  Counter,
  Histogram,
  Gauge,
  Registry,
  collectDefaultMetrics,
} from "prom-client";
import type { Request, Response, Application, NextFunction } from "express";

export interface MetricLabels {
  [key: string]: string;
}

export interface MetricsConfig {
  prefix?: string;
  defaultLabels?: MetricLabels;
}

export class MetricsCollector {
  private registry: Registry;
  private prefix: string;

  private httpRequestsTotal!: Counter<string>;
  private httpRequestDuration!: Histogram<string>;
  private httpRequestsInFlight!: Gauge<string>;

  private dbQueriesTotal!: Counter<string>;
  private dbQueryDuration!: Histogram<string>;

  private jobsTotal!: Counter<string>;
  private jobDuration!: Histogram<string>;
  private jobsActive!: Gauge<string>;

  private customCounters: Map<string, Counter<string>> = new Map();
  private customHistograms: Map<string, Histogram<string>> = new Map();
  private customGauges: Map<string, Gauge<string>> = new Map();

  constructor(config: MetricsConfig = {}) {
    this.prefix = config.prefix || "buildlish";
    this.registry = new Registry();

    collectDefaultMetrics({
      register: this.registry,
      prefix: `${this.prefix}_`,
    });

    this.setupHttpMetrics();
    this.setupDbMetrics();
    this.setupJobMetrics();
  }

  private setupHttpMetrics() {
    this.httpRequestsTotal = new Counter({
      name: `${this.prefix}_http_requests_total`,
      help: "Total number of HTTP requests",
      labelNames: ["method", "route", "status"],
      registers: [this.registry],
    });

    this.httpRequestDuration = new Histogram({
      name: `${this.prefix}_http_request_duration_seconds`,
      help: "Duration of HTTP requests in seconds",
      labelNames: ["method", "route"],
      buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5, 10],
      registers: [this.registry],
    });

    this.httpRequestsInFlight = new Gauge({
      name: `${this.prefix}_http_requests_in_flight`,
      help: "Number of HTTP requests currently being processed",
      registers: [this.registry],
    });
  }

  private setupDbMetrics() {
    this.dbQueriesTotal = new Counter({
      name: `${this.prefix}_db_queries_total`,
      help: "Total number of database queries",
      labelNames: ["operation", "table"],
      registers: [this.registry],
    });

    this.dbQueryDuration = new Histogram({
      name: `${this.prefix}_db_query_duration_seconds`,
      help: "Duration of database queries in seconds",
      labelNames: ["operation", "table"],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
      registers: [this.registry],
    });
  }

  private setupJobMetrics() {
    this.jobsTotal = new Counter({
      name: `${this.prefix}_jobs_total`,
      help: "Total number of jobs processed",
      labelNames: ["job_name", "status"],
      registers: [this.registry],
    });

    this.jobDuration = new Histogram({
      name: `${this.prefix}_job_duration_seconds`,
      help: "Duration of jobs in seconds",
      labelNames: ["job_name"],
      buckets: [0.1, 0.5, 1, 5, 10, 30, 60, 300],
      registers: [this.registry],
    });

    this.jobsActive = new Gauge({
      name: `${this.prefix}_jobs_active`,
      help: "Number of active jobs",
      labelNames: ["job_name"],
      registers: [this.registry],
    });
  }

  recordHttpRequest(
    method: string,
    route: string,
    status: number,
    durationMs: number,
  ) {
    this.httpRequestsTotal.inc({ method, route, status });
    this.httpRequestDuration.observe({ method, route }, durationMs / 1000);
  }

  /** Increment the in-flight request gauge (call when a request starts). */
  markRequestStart() {
    this.httpRequestsInFlight.inc();
  }

  /** Decrement the in-flight request gauge (call when a request ends). */
  markRequestEnd() {
    this.httpRequestsInFlight.dec();
  }

  setHttpRequestsInFlight(count: number) {
    this.httpRequestsInFlight.set(count);
  }

  recordDbQuery(operation: string, table: string, durationMs: number) {
    this.dbQueriesTotal.inc({ operation, table });
    this.dbQueryDuration.observe({ operation, table }, durationMs / 1000);
  }

  recordJobStart(jobName: string) {
    this.jobsActive.inc({ job_name: jobName });
  }

  recordJobEnd(
    jobName: string,
    durationMs: number,
    status: "success" | "error",
  ) {
    this.jobsActive.dec({ job_name: jobName });
    this.jobsTotal.inc({ job_name: jobName, status });
    this.jobDuration.observe({ job_name: jobName }, durationMs / 1000);
  }

  getOrCreateCounter(
    name: string,
    help: string,
    labelNames: string[] = [],
  ): Counter<string> {
    const key = `${name}_${labelNames.join("_")}`;
    if (!this.customCounters.has(key)) {
      const counter = new Counter({
        name: `${this.prefix}_${name}`,
        help,
        labelNames,
        registers: [this.registry],
      });
      this.customCounters.set(key, counter);
    }
    return this.customCounters.get(key)!;
  }

  getOrCreateHistogram(
    name: string,
    help: string,
    labelNames: string[] = [],
    buckets: number[] = [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  ): Histogram<string> {
    const key = `${name}_${labelNames.join("_")}`;
    if (!this.customHistograms.has(key)) {
      const histogram = new Histogram({
        name: `${this.prefix}_${name}`,
        help,
        labelNames,
        buckets,
        registers: [this.registry],
      });
      this.customHistograms.set(key, histogram);
    }
    return this.customHistograms.get(key)!;
  }

  getOrCreateGauge(
    name: string,
    help: string,
    labelNames: string[] = [],
  ): Gauge<string> {
    const key = `${name}_${labelNames.join("_")}`;
    if (!this.customGauges.has(key)) {
      const gauge = new Gauge({
        name: `${this.prefix}_${name}`,
        help,
        labelNames,
        registers: [this.registry],
      });
      this.customGauges.set(key, gauge);
    }
    return this.customGauges.get(key)!;
  }

  async getMetrics(): Promise<string> {
    return this.registry.metrics();
  }

  async getMetricsAsJson(): Promise<any> {
    return this.registry.getMetricsAsJSON();
  }

  getRegistry(): Registry {
    return this.registry;
  }
}

let metricsInstance: MetricsCollector | null = null;

export function initMetrics(config?: MetricsConfig): MetricsCollector {
  if (!metricsInstance) {
    metricsInstance = new MetricsCollector(config);
  }
  return metricsInstance;
}

export function getMetrics(): MetricsCollector {
  if (!metricsInstance) {
    return initMetrics();
  }
  return metricsInstance;
}

export function createMetricsMiddleware() {
  return function metricsRoutes(app: Application) {
    app.get("/metrics", async (_req: Request, res: Response) => {
      try {
        const metrics = await getMetrics().getMetrics();
        res.set("Content-Type", "text/plain");
        res.send(metrics);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    app.get("/metrics/json", async (_req: Request, res: Response) => {
      try {
        const metrics = await getMetrics().getMetricsAsJson();
        res.json(metrics);
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });
  };
}

export const metrics = getMetrics();

/**
 * Collapse high-cardinality path segments (UUIDs, numeric ids) to `:id`
 * and cap depth so the `route` label stays bounded — unbounded label
 * cardinality is the #1 way to blow up a Prometheus server.
 */
export function normalizeRoute(path: string): string {
  return path
    .split("?")[0]!
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/:id")
    .replace(/\/\d+/g, "/:id")
    .split("/")
    .slice(0, 5)
    .join("/") || "/";
}

/**
 * Express middleware that times every request into the prom-client
 * registry (counter + histogram) and tracks in-flight requests. Pair
 * with a `/metrics` route backed by `getMetrics().getMetrics()`.
 */
export function httpMetricsMiddleware() {
  return function httpMetrics(req: Request, res: Response, next: NextFunction) {
    if (req.path === "/metrics" || req.path === "/metrics/json") return next();
    const collector = getMetrics();
    const start = process.hrtime.bigint();
    collector.markRequestStart();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      collector.markRequestEnd();
      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const route = normalizeRoute(req.originalUrl || req.path);
      collector.recordHttpRequest(req.method, route, res.statusCode, durationMs);
    };
    res.on("finish", finish);
    res.on("close", finish);
    next();
  };
}
