/**
 * Console UI fixtures. Mirrors the field shape of platform_* models but
 * lives client-side so the UI is browseable before the orchestrator API
 * is wired. Replace every `getFixture*` call with a PlatformClient call
 * when the API is live; the field names already match.
 */

export interface FxEnvironment {
  id: string
  slug: string
  name: string
  kind: 'production' | 'staging' | 'development' | 'preview'
  tier: 'shared' | 'dedicated' | 'isolated'
  region: string
  status: 'provisioning' | 'running' | 'stopped' | 'sleeping' | 'failed' | 'deleting'
  publicHost: string
  runtimeUrl: string
  activeDeploymentId?: string
  lastDeployedAt?: string
  installedModuleCount: number
}

export interface FxDeployment {
  id: string
  environmentId: string
  environmentSlug: string
  sequence: number
  status: 'queued' | 'building' | 'migrating' | 'rolling_out' | 'succeeded' | 'failed' | 'cancelled' | 'superseded'
  source: 'console' | 'cli' | 'api' | 'git' | 'rollback' | 'auto-heal'
  trigger: 'module_install' | 'module_update' | 'module_remove' | 'config_change' | 'image_update' | 'manual' | 'rollback'
  commitSha?: string
  createdAt: string
  finishedAt?: string
  durationMs?: number
  actorEmail?: string
  moduleVersions: Record<string, string>
}

export interface FxModuleInstall {
  id: string
  moduleCode: string
  moduleName: string
  installedVersion: string
  targetVersion: string
  status: 'installed' | 'pending' | 'updating' | 'failed'
  autoUpdate: boolean
  installedAt: string
}

export interface FxApiKey {
  id: string
  name: string
  prefix: string
  scope: 'workspace' | 'environment'
  scopeLabel: string
  lastUsedAt?: string
  createdAt: string
  status: 'active' | 'revoked'
}

export interface FxActivity {
  id: string
  ts: string
  actor: string
  action: string
  summary: string
  subjectKind?: string
}

const HOSTS = (slug: string) => ({
  prod: `${slug}.buildlish.app`,
  staging: `staging.${slug}.buildlish.app`,
  dev: `dev.${slug}.buildlish.app`,
})

function iso(offsetMin: number): string {
  return new Date(Date.now() - offsetMin * 60_000).toISOString()
}

export function getEnvironments(workspaceSlug: string): FxEnvironment[] {
  const h = HOSTS(workspaceSlug)
  return [
    {
      id: 'env_prod',
      slug: 'production',
      name: 'Production',
      kind: 'production',
      tier: 'dedicated',
      region: 'us-east-1',
      status: 'running',
      publicHost: h.prod,
      runtimeUrl: 'https://runtime-prod-9f3a.internal.buildlish.app',
      activeDeploymentId: 'dep_42',
      lastDeployedAt: iso(45),
      installedModuleCount: 8,
    },
    {
      id: 'env_staging',
      slug: 'staging',
      name: 'Staging',
      kind: 'staging',
      tier: 'shared',
      region: 'us-east-1',
      status: 'running',
      publicHost: h.staging,
      runtimeUrl: 'https://runtime-stg-7c1d.internal.buildlish.app',
      activeDeploymentId: 'dep_41',
      lastDeployedAt: iso(180),
      installedModuleCount: 9,
    },
    {
      id: 'env_dev',
      slug: 'development',
      name: 'Development',
      kind: 'development',
      tier: 'shared',
      region: 'us-east-1',
      status: 'sleeping',
      publicHost: h.dev,
      runtimeUrl: 'https://runtime-dev-2e8b.internal.buildlish.app',
      activeDeploymentId: 'dep_39',
      lastDeployedAt: iso(1440 * 2),
      installedModuleCount: 6,
    },
  ]
}

export function getDeployments(): FxDeployment[] {
  return [
    {
      id: 'dep_42', environmentId: 'env_prod', environmentSlug: 'production',
      sequence: 42, status: 'succeeded', source: 'console', trigger: 'module_update',
      commitSha: '9f3a1c8', createdAt: iso(48), finishedAt: iso(45), durationMs: 178_000,
      actorEmail: 'you@example.com',
      moduleVersions: { base: '1.0.4', crm: '1.4.2', accounting: '0.9.0', mosaic: '0.2.1' },
    },
    {
      id: 'dep_43', environmentId: 'env_staging', environmentSlug: 'staging',
      sequence: 43, status: 'building', source: 'cli', trigger: 'manual',
      commitSha: 'a02e7b1', createdAt: iso(2),
      actorEmail: 'sara@acme.co',
      moduleVersions: { base: '1.0.4', crm: '1.5.0-rc.1', accounting: '0.9.0', mosaic: '0.2.2' },
    },
    {
      id: 'dep_41', environmentId: 'env_staging', environmentSlug: 'staging',
      sequence: 41, status: 'succeeded', source: 'git', trigger: 'module_update',
      commitSha: '7c1d4ab', createdAt: iso(185), finishedAt: iso(180), durationMs: 142_000,
      actorEmail: 'sara@acme.co',
      moduleVersions: { base: '1.0.4', crm: '1.4.2', accounting: '0.9.0', mosaic: '0.2.1' },
    },
    {
      id: 'dep_40', environmentId: 'env_prod', environmentSlug: 'production',
      sequence: 40, status: 'failed', source: 'console', trigger: 'image_update',
      commitSha: '4b8e2f0', createdAt: iso(2890), finishedAt: iso(2885), durationMs: 96_000,
      actorEmail: 'you@example.com',
      moduleVersions: { base: '1.0.3', crm: '1.4.1', accounting: '0.9.0', mosaic: '0.2.0' },
    },
    {
      id: 'dep_39', environmentId: 'env_dev', environmentSlug: 'development',
      sequence: 39, status: 'succeeded', source: 'console', trigger: 'manual',
      commitSha: '2e8b9c4', createdAt: iso(1440 * 2 + 5), finishedAt: iso(1440 * 2), durationMs: 110_000,
      actorEmail: 'you@example.com',
      moduleVersions: { base: '1.0.3', crm: '1.4.1', mosaic: '0.2.0' },
    },
  ]
}

export function getDeployment(id: string): FxDeployment | undefined {
  return getDeployments().find((d) => d.id === id)
}

export function getModuleInstalls(envId: string): FxModuleInstall[] {
  const base = [
    { id: 'mi_1', moduleCode: 'base',       moduleName: 'Base',         installedVersion: '1.0.4', targetVersion: '1.0.4', status: 'installed' as const, autoUpdate: true,  installedAt: iso(60 * 24 * 14) },
    { id: 'mi_2', moduleCode: 'crm',        moduleName: 'CRM',          installedVersion: '1.4.2', targetVersion: '1.4.2', status: 'installed' as const, autoUpdate: false, installedAt: iso(60 * 24 * 9)  },
    { id: 'mi_3', moduleCode: 'accounting', moduleName: 'Accounting',   installedVersion: '0.9.0', targetVersion: '0.9.0', status: 'installed' as const, autoUpdate: false, installedAt: iso(60 * 24 * 7)  },
    { id: 'mi_4', moduleCode: 'mosaic',     moduleName: 'Mosaic',       installedVersion: '0.2.1', targetVersion: '0.2.2', status: 'pending'   as const, autoUpdate: true,  installedAt: iso(60 * 24 * 5)  },
    { id: 'mi_5', moduleCode: 'workflow',   moduleName: 'Workflow',     installedVersion: '1.1.0', targetVersion: '1.1.0', status: 'installed' as const, autoUpdate: false, installedAt: iso(60 * 24 * 4)  },
    { id: 'mi_6', moduleCode: 'webhook',    moduleName: 'Webhooks',     installedVersion: '1.0.0', targetVersion: '1.0.0', status: 'installed' as const, autoUpdate: true,  installedAt: iso(60 * 24 * 3)  },
  ]
  return envId === 'env_dev' ? base.slice(0, 4) : base
}

export function getApiKeys(): FxApiKey[] {
  return [
    { id: 'ak_1', name: 'CLI (laptop)',     prefix: 'blsh_live_8f3a',  scope: 'workspace',  scopeLabel: 'workspace',  lastUsedAt: iso(35),  createdAt: iso(60*24*30), status: 'active' },
    { id: 'ak_2', name: 'CI / GitHub',      prefix: 'blsh_live_2c91',  scope: 'workspace',  scopeLabel: 'workspace',  lastUsedAt: iso(110), createdAt: iso(60*24*60), status: 'active' },
    { id: 'ak_3', name: 'Webhook bridge',   prefix: 'blsh_env_7e4b',   scope: 'environment',scopeLabel: 'production', lastUsedAt: iso(8),   createdAt: iso(60*24*10), status: 'active' },
    { id: 'ak_4', name: 'Legacy importer',  prefix: 'blsh_live_a13d',  scope: 'workspace',  scopeLabel: 'workspace',                       createdAt: iso(60*24*180),status: 'revoked' },
  ]
}

export function getActivity(): FxActivity[] {
  return [
    { id: 'a1', ts: iso(2),   actor: 'sara@acme.co',    action: 'deployment.started', summary: 'Started deployment #43 to staging', subjectKind: 'Deployment' },
    { id: 'a2', ts: iso(45),  actor: 'you@example.com', action: 'deployment.succeeded', summary: 'Deployment #42 to production succeeded in 2m 58s', subjectKind: 'Deployment' },
    { id: 'a3', ts: iso(180), actor: 'sara@acme.co',    action: 'module.updated',  summary: 'Updated crm 1.4.1 → 1.4.2 in staging', subjectKind: 'ModuleInstall' },
    { id: 'a4', ts: iso(420), actor: 'you@example.com', action: 'domain.added',    summary: 'Added custom domain app.acmemotors.com to production', subjectKind: 'Domain' },
    { id: 'a5', ts: iso(900), actor: 'you@example.com', action: 'member.invited',  summary: 'Invited khalid@acme.co as developer',  subjectKind: 'Invitation' },
    { id: 'a6', ts: iso(2885),actor: 'you@example.com', action: 'deployment.failed',summary: 'Deployment #40 to production failed during migration', subjectKind: 'Deployment' },
    { id: 'a7', ts: iso(60*24*2), actor: 'you@example.com', action: 'environment.created', summary: 'Created environment production (dedicated, us-east-1)', subjectKind: 'Environment' },
  ]
}

import type { LogLine } from '@/components/LogViewer'

export function getBuildLogs(deploymentId: string): LogLine[] {
  const base = new Date('2026-05-27T12:00:00Z').getTime()
  const tick = (n: number) => new Date(base + n * 1000).toISOString()
  return [
    { ts: tick(0),   level: 'info',  source: 'orchestrator', message: `Deployment ${deploymentId} queued` },
    { ts: tick(1),   level: 'info',  source: 'orchestrator', message: 'Resolving module versions…' },
    { ts: tick(2),   level: 'info',  source: 'registry',     message: 'base@1.0.4 ✓' },
    { ts: tick(2),   level: 'info',  source: 'registry',     message: 'crm@1.4.2 ✓' },
    { ts: tick(3),   level: 'info',  source: 'registry',     message: 'accounting@0.9.0 ✓' },
    { ts: tick(4),   level: 'info',  source: 'registry',     message: 'mosaic@0.2.1 ✓' },
    { ts: tick(5),   level: 'info',  source: 'builder',      message: 'Building runtime image…' },
    { ts: tick(6),   level: 'debug', source: 'builder',      message: 'pnpm install (cached)' },
    { ts: tick(18),  level: 'debug', source: 'builder',      message: 'turbo build base crm accounting mosaic' },
    { ts: tick(72),  level: 'info',  source: 'builder',      message: 'Image ghcr.io/buildlish/runtime@sha256:9f3a1c8… (412 MB)' },
    { ts: tick(75),  level: 'info',  source: 'migrator',     message: 'Running migrations in env_prod schema…' },
    { ts: tick(82),  level: 'info',  source: 'migrator',     message: '12 migrations applied (7 noops)' },
    { ts: tick(85),  level: 'info',  source: 'rollout',      message: 'Spawning runtime container (2 CPU, 4 GB)' },
    { ts: tick(95),  level: 'info',  source: 'rollout',      message: 'Health check passed (3/3)' },
    { ts: tick(120), level: 'info',  source: 'rollout',      message: 'Cutover: 100% of traffic on new revision' },
    { ts: tick(122), level: 'info',  source: 'router',       message: 'Routing yahya.buildlish.app → runtime-prod-9f3a' },
    { ts: tick(124), level: 'info',  source: 'orchestrator', message: 'Deployment succeeded in 2m 4s' },
  ]
}

export function getRuntimeLogs(): LogLine[] {
  const base = Date.now() - 8 * 60_000
  const tick = (n: number) => new Date(base + n * 1000).toISOString()
  return [
    { ts: tick(0),   level: 'info',  source: 'runtime',       message: 'Worker pool warmed (4 workers)' },
    { ts: tick(5),   level: 'info',  source: 'http',          message: 'GET /api/v1/sale_orders 200 84ms' },
    { ts: tick(7),   level: 'info',  source: 'http',          message: 'POST /api/v1/auth/login 200 142ms' },
    { ts: tick(11),  level: 'debug', source: 'cache',         message: 'Hit user_context:u_8f3a (ttl=300s)' },
    { ts: tick(18),  level: 'info',  source: 'http',          message: 'GET /api/v1/crm_leads 200 51ms' },
    { ts: tick(23),  level: 'warn',  source: 'rate-limiter',  message: 'Tenant t_acme nearing API quota (812/1000 in window)' },
    { ts: tick(45),  level: 'info',  source: 'workflow',      message: 'Executed workflow lead.qualify (run_id=wf_3a91, 4 steps, 612ms)' },
    { ts: tick(68),  level: 'info',  source: 'http',          message: 'GET /api/v1/acc_invoices 200 38ms' },
    { ts: tick(120), level: 'error', source: 'integration',   message: 'Stripe webhook handler raised: missing signature header' },
    { ts: tick(122), level: 'info',  source: 'integration',   message: 'Retrying webhook (attempt 2/5) in 30s' },
    { ts: tick(180), level: 'info',  source: 'scheduler',     message: 'Running cron job daily_kpi_email (next: 2026-05-28T07:00Z)' },
    { ts: tick(240), level: 'info',  source: 'http',          message: 'POST /api/v1/sale_orders 201 211ms' },
    { ts: tick(310), level: 'info',  source: 'realtime',      message: '14 socket clients connected' },
    { ts: tick(420), level: 'info',  source: 'http',          message: 'GET /api/v1/dashboards/sales 200 71ms' },
  ]
}

export function formatDuration(ms?: number): string {
  if (!ms) return '—'
  if (ms < 1000) return `${ms} ms`
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  return `${m}m ${s % 60}s`
}
