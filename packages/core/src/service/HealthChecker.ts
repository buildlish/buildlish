import type { Pool } from "pg";
import type { Redis } from "ioredis";
import type { Request, Response, Application } from "express";

export interface HealthCheckResult {
  status: "healthy" | "degraded" | "unhealthy";
  timestamp: string;
  checks: {
    database?: ComponentHealth;
    redis?: ComponentHealth;
    dependencies?: DependencyHealth[];
  };
  uptime: number;
  version: string;
}

export interface ComponentHealth {
  status: "healthy" | "degraded" | "unhealthy";
  latencyMs?: number;
  error?: string;
}

export interface DependencyHealth {
  name: string;
  url: string;
  status: "healthy" | "degraded" | "unhealthy";
  latencyMs?: number;
  error?: string;
}

export interface HealthCheckOptions {
  includeDependencies?: boolean;
  timeoutMs?: number;
}

const startTime = Date.now();

export class HealthChecker {
  private static dbPool: Pool | null = null;
  private static redisClient: Redis | null = null;
  private static dependencies: Array<{ name: string; url: string }> = [];

  static registerDatabase(pool: Pool) {
    this.dbPool = pool;
  }

  static registerRedis(client: Redis) {
    this.redisClient = client;
  }

  static registerDependency(name: string, url: string) {
    this.dependencies.push({ name, url });
  }

  static async checkDatabase(): Promise<ComponentHealth> {
    if (!this.dbPool) {
      return { status: "unhealthy", error: "Database not registered" };
    }

    const start = Date.now();
    try {
      await this.dbPool.query("SELECT 1");
      return {
        status: "healthy",
        latencyMs: Date.now() - start,
      };
    } catch (error: any) {
      return {
        status: "unhealthy",
        latencyMs: Date.now() - start,
        error: error.message,
      };
    }
  }

  static async checkRedis(): Promise<ComponentHealth> {
    if (!this.redisClient) {
      return { status: "unhealthy", error: "Redis not registered" };
    }

    const start = Date.now();
    try {
      await this.redisClient.ping();
      return {
        status: "healthy",
        latencyMs: Date.now() - start,
      };
    } catch (error: any) {
      return {
        status: "unhealthy",
        latencyMs: Date.now() - start,
        error: error.message,
      };
    }
  }

  static async checkDependency(
    url: string,
    timeoutMs: number = 5000,
  ): Promise<DependencyHealth> {
    const name = new URL(url).hostname;
    const start = Date.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(url, {
        method: "HEAD",
        signal: controller.signal,
      });

      clearTimeout(timeout);

      return {
        name,
        url,
        status: response.ok ? "healthy" : "degraded",
        latencyMs: Date.now() - start,
      };
    } catch (error: any) {
      return {
        name,
        url,
        status: "unhealthy",
        latencyMs: Date.now() - start,
        error: error.message,
      };
    }
  }

  static async checkAll(
    options: HealthCheckOptions = {},
  ): Promise<HealthCheckResult> {
    const { includeDependencies = false, timeoutMs = 5000 } = options;

    const [dbHealth, redisHealth] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
    ]);

    const dependencyChecks: DependencyHealth[] = [];
    if (includeDependencies && this.dependencies.length > 0) {
      const depPromises = this.dependencies.map((dep) =>
        this.checkDependency(dep.url, timeoutMs),
      );
      const results = await Promise.all(depPromises);
      dependencyChecks.push(...results);
    }

    const hasUnhealthy =
      dbHealth.status === "unhealthy" ||
      redisHealth.status === "unhealthy" ||
      dependencyChecks.some((d) => d.status === "unhealthy");

    const hasDegraded =
      dbHealth.status === "degraded" ||
      redisHealth.status === "degraded" ||
      dependencyChecks.some((d) => d.status === "degraded");

    let overallStatus: "healthy" | "degraded" | "unhealthy" = "healthy";
    if (hasUnhealthy) overallStatus = "unhealthy";
    else if (hasDegraded) overallStatus = "degraded";

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      checks: {
        database: dbHealth,
        redis: redisHealth,
        dependencies:
          dependencyChecks.length > 0 ? dependencyChecks : undefined,
      },
      uptime: Date.now() - startTime,
      version: process.env.APP_VERSION || "1.0.0",
    };
  }

  static async checkLiveness(): Promise<{ status: string }> {
    return { status: "ok" };
  }

  static async checkReadiness(): Promise<{ status: string; error?: string }> {
    const dbHealth = await this.checkDatabase();
    const redisHealth = await this.checkRedis();

    if (dbHealth.status === "unhealthy") {
      return { status: "not_ready", error: "Database unavailable" };
    }

    if (redisHealth.status === "unhealthy") {
      return { status: "not_ready", error: "Redis unavailable" };
    }

    return { status: "ready" };
  }
}

export function createHealthMiddleware() {
  return function healthRoutes(app: Application) {
    app.get("/health", async (_req: Request, res: Response) => {
      const result = await HealthChecker.checkAll();
      const statusCode =
        result.status === "healthy"
          ? 200
          : result.status === "degraded"
            ? 200
            : 503;
      res.status(statusCode).json(result);
    });

    app.get("/health/live", async (_req: Request, res: Response) => {
      const result = await HealthChecker.checkLiveness();
      res.json(result);
    });

    app.get("/health/ready", async (_req: Request, res: Response) => {
      const result = await HealthChecker.checkReadiness();
      const statusCode = result.status === "ready" ? 200 : 503;
      res.status(statusCode).json(result);
    });
  };
}
