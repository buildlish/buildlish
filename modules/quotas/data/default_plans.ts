/**
 * Default plans seeded on module install. Tiers loosely match the
 * canonical SaaS curve (free / pro / business / enterprise). Numbers
 * are reasonable starters — change them via the Apps UI or by editing
 * this file and re-installing the module.
 *
 * Resource conventions live in src/types.ts. Adding a new resource:
 *   1. Add it to the relevant tier(s) here with `{ amount, period }`.
 *   2. Whatever code emits the consumption (middleware / hook /
 *      explicit call) references the same resource code.
 *   3. Optional: surface in the tenant's billing UI by reading
 *      `QuotaService.getLimits(tenantId)`.
 */
export default {
  model: 'tenant_quota_plans',
  noupdate: false,        // re-seed every install — keeps numbers in sync with this file
  records: [
    {
      xmlid: 'quotas.plan_free',
      code: 'free',
      name: 'Free',
      description: 'Single-team trial. Hard caps; no SLA.',
      tier: 'free',
      isActive: true,
      isDefault: true,
      limits: {
        'api.calls.per_minute':  { amount: 60,           period: 'minute' },
        'api.calls.per_day':     { amount: 5000,         period: 'day' },
        'storage.bytes':         { amount: 1_073_741_824, period: 'none' },   // 1 GiB
        'users.seats':           { amount: 3,            period: 'none' },
        'ai.tokens.per_month':   { amount: 50_000,       period: 'month' },
        'jobs.per_day':          { amount: 1_000,        period: 'day' },
      },
    },
    {
      xmlid: 'quotas.plan_starter',
      code: 'starter',
      name: 'Starter',
      description: 'Small teams getting started. Soft caps with throttling.',
      tier: 'starter',
      isActive: true,
      isDefault: false,
      limits: {
        'api.calls.per_minute':  { amount: 300,          period: 'minute' },
        'api.calls.per_day':     { amount: 50_000,       period: 'day' },
        'storage.bytes':         { amount: 5_368_709_120, period: 'none' },   // 5 GiB
        'users.seats':           { amount: 10,           period: 'none' },
        'ai.tokens.per_month':   { amount: 500_000,      period: 'month' },
        'jobs.per_day':          { amount: 10_000,       period: 'day' },
      },
    },
    {
      xmlid: 'quotas.plan_pro',
      code: 'pro',
      name: 'Pro',
      description: 'Production workloads, generous quotas, prioritised support.',
      tier: 'pro',
      isActive: true,
      isDefault: false,
      limits: {
        'api.calls.per_minute':  { amount: 1_200,         period: 'minute' },
        'api.calls.per_day':     { amount: 500_000,       period: 'day' },
        'storage.bytes':         { amount: 53_687_091_200, period: 'none' },  // 50 GiB
        'users.seats':           { amount: 50,            period: 'none' },
        'ai.tokens.per_month':   { amount: 5_000_000,     period: 'month' },
        'jobs.per_day':          { amount: 100_000,       period: 'day' },
      },
    },
    {
      xmlid: 'quotas.plan_business',
      code: 'business',
      name: 'Business',
      description: 'High-throughput orgs, soft throttling, audit retention.',
      tier: 'business',
      isActive: true,
      isDefault: false,
      limits: {
        'api.calls.per_minute':  { amount: 6_000,           period: 'minute', enforcement: 'throttle' },
        'api.calls.per_day':     { amount: 5_000_000,       period: 'day' },
        'storage.bytes':         { amount: 536_870_912_000, period: 'none' }, // 500 GiB
        'users.seats':           { amount: 250,             period: 'none' },
        'ai.tokens.per_month':   { amount: 50_000_000,      period: 'month' },
        'jobs.per_day':          { amount: 1_000_000,       period: 'day' },
      },
    },
    {
      xmlid: 'quotas.plan_enterprise',
      code: 'enterprise',
      name: 'Enterprise',
      description: 'Custom limits. Storage + seats negotiated; rate limits soft-only.',
      tier: 'enterprise',
      isActive: true,
      isDefault: false,
      limits: {
        // Enterprise: defaults are very generous, real numbers set via
        // per-tenant overrides on the assignment row.
        'api.calls.per_minute':  { amount: 60_000,            period: 'minute', enforcement: 'soft' },
        'api.calls.per_day':     { amount: 100_000_000,       period: 'day',    enforcement: 'soft' },
        'storage.bytes':         { amount: 5_497_558_138_880, period: 'none' }, // 5 TiB
        'users.seats':           { amount: 10_000,            period: 'none' },
        'ai.tokens.per_month':   { amount: 1_000_000_000,     period: 'month',  enforcement: 'soft' },
        'jobs.per_day':          { amount: 100_000_000,       period: 'day',    enforcement: 'soft' },
      },
    },
  ],
}
