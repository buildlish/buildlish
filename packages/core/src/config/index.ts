import { z } from "zod";
import dotenv from "dotenv";
import path from "path";
import { existsSync } from "fs";

// Load .env from project root - find root by looking for package.json
let currentDir = process.cwd();
while (!existsSync(path.join(currentDir, "turbo.json"))) {
  const parentDir = path.dirname(currentDir);
  if (parentDir === currentDir) break; // reached filesystem root
  currentDir = parentDir;
}
dotenv.config({ path: path.join(currentDir, ".env") });

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.string().default("3000"),

  DATABASE_PROVIDER: z.enum(["postgres", "supabase"]).default("postgres"),
  DATABASE_URL: z.string().min(1),
  DATABASE_POOL_SIZE: z.string().transform(Number).default("20"),

  // Supabase-specific
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),

  REDIS_URL: z.string().default("redis://localhost:6379"),
  REDIS_PASSWORD: z.string().optional(),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("1d"),
  SESSION_SECRET: z.string().min(32),
  ENCRYPTION_KEY: z.string().min(32),

  BCRYPT_ROUNDS: z.string().transform(Number).default("10"),

  ENABLE_MULTI_TENANT: z
    .string()
    .transform((val) => val === "true")
    .default("true"),
  ENABLE_AUDIT_LOG: z
    .string()
    .transform((val) => val === "true")
    .default("true"),
  ENABLE_SOFT_DELETE: z
    .string()
    .transform((val) => val === "true")
    .default("true"),
  ENABLE_CACHE: z
    .string()
    .transform((val) => val === "true")
    .default("true"),
  ENABLE_QUEUE: z
    .string()
    .transform((val) => val === "true")
    .default("true"),

  DEFAULT_TENANT_ID: z.string().uuid().optional(),

  // Database-per-tenant settings
  TENANT_STRATEGY: z.enum(["row", "database"]).default("row"),
  TENANT_DB_PREFIX: z.string().default("buildlish_"),
  TENANT_MAX_POOLS: z.string().transform(Number).default("50"),
  TENANT_POOL_IDLE_TIMEOUT: z.string().transform(Number).default("300"),

  RATE_LIMIT_WINDOW: z.string().transform(Number).default("60"),
  RATE_LIMIT_MAX_REQUESTS: z.string().transform(Number).default("100"),

  LOG_LEVEL: z
    .enum(["error", "warn", "info", "debug", "verbose"])
    .default("info"),
  LOG_TO_FILE: z
    .string()
    .transform((val) => val === "true")
    .default("false"),
  LOG_QUERIES: z
    .string()
    .transform((val) => val === "true")
    .default("false"),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().transform(Number).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  SMTP_FROM: z.string().email().optional(),

  STORAGE_PROVIDER: z.enum(["db", "s3", "s3api", "supabase"]).default("db"),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY: z.string().optional(),
  S3_SECRET_KEY: z.string().optional(),
  S3_ENDPOINT: z.string().optional(),

  AUTH_SERVICE_URL: z.string().url().optional(),
  GATEWAY_URL: z.string().url().optional(),
  WEB_APP_URL: z.string().url().optional(),

  SENTRY_DSN: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  ADMIN_SETUP_KEY: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
});

type EnvConfig = z.infer<typeof envSchema>;

class Configuration {
  private config: EnvConfig;

  constructor() {
    const result = envSchema.safeParse(process.env);

    if (!result.success) {
      console.error("Invalid environment configuration:");
      console.error(result.error.format());
      throw new Error("Invalid environment configuration");
    }

    this.config = result.data;
  }

  get<K extends keyof EnvConfig>(key: K): EnvConfig[K] {
    return this.config[key];
  }

  getAll(): EnvConfig {
    return this.config;
  }

  isDevelopment(): boolean {
    return this.config.NODE_ENV === "development";
  }

  isProduction(): boolean {
    return this.config.NODE_ENV === "production";
  }

  isTest(): boolean {
    return this.config.NODE_ENV === "test";
  }

  isMultiTenant(): boolean {
    return this.config.ENABLE_MULTI_TENANT;
  }

  getTenantStrategy(): "row" | "database" {
    return this.config.TENANT_STRATEGY;
  }

  isMultiDatabase(): boolean {
    return this.config.TENANT_STRATEGY === "database";
  }

  isAuditEnabled(): boolean {
    return this.config.ENABLE_AUDIT_LOG;
  }

  isSoftDeleteEnabled(): boolean {
    return this.config.ENABLE_SOFT_DELETE;
  }

  isCacheEnabled(): boolean {
    return this.config.ENABLE_CACHE;
  }

  isQueueEnabled(): boolean {
    return this.config.ENABLE_QUEUE;
  }

  getDatabaseProvider(): "postgres" | "supabase" {
    return this.config.DATABASE_PROVIDER;
  }

  isSupabase(): boolean {
    return this.config.DATABASE_PROVIDER === "supabase";
  }

  getSupabaseUrl(): string | undefined {
    return this.config.SUPABASE_URL;
  }

  getSupabaseAnonKey(): string | undefined {
    return this.config.SUPABASE_ANON_KEY;
  }

  getSupabaseServiceKey(): string | undefined {
    return this.config.SUPABASE_SERVICE_KEY;
  }

  getDatabaseUrl(): string {
    return this.config.DATABASE_URL;
  }

  getRedisUrl(): string {
    return this.config.REDIS_URL;
  }

  getJwtSecret(): string {
    return this.config.JWT_SECRET;
  }

  getPort(): string {
    return this.config.PORT;
  }

  getLogLevel(): string {
    return this.config.LOG_LEVEL;
  }
}

export const config = new Configuration();

export const getEnv = <K extends keyof EnvConfig>(key: K): EnvConfig[K] => {
  return config.get(key);
};
