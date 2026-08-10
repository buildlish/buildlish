import { BaseModel, Model } from '@buildlish/core'

/**
 * TenantQuotaPlan — named bundle of resource limits.
 *
 * A plan is platform-wide (multiTenant: false) so the SaaS operator
 * defines "free", "pro", "enterprise" once and assigns tenants to
 * them via TenantQuotaAssignment. The actual numbers live in the
 * `limits` JSON keyed by resource code:
 *
 *   {
 *     "api.calls.per_minute":  { amount: 600,        period: "minute" },
 *     "api.calls.per_day":     { amount: 100000,     period: "day"    },
 *     "storage.bytes":         { amount: 5368709120, period: "none"   },
 *     "users.seats":           { amount: 25,         period: "none"   },
 *     "ai.tokens.per_month":   { amount: 1000000,    period: "month"  },
 *     "records.contacts":      { amount: 50000,      period: "none"   }
 *   }
 *
 * `period: "none"` means a static cap (current value compared to
 * limit). The time-based periods reset their counters automatically
 * on the window boundary (QuotaService.consume() does the rollover
 * lazily on first hit after the boundary passes).
 *
 * `enforcement` per resource: 'hard' rejects when over, 'soft' allows
 * and emits an audit event, 'throttle' is the rate-limit variant
 * (caller decides what to do — middleware returns 429).
 */
@Model({
  tableName: 'tenant_quota_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class TenantQuotaPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    tier: {
      type: 'enum',
      enumName: 'tenant_quota_tier_enum',
      enum: ['free', 'starter', 'pro', 'business', 'enterprise', 'custom'],
      default: 'custom',
    },
    isActive: { type: 'boolean', default: true },
    isDefault: { type: 'boolean', default: false },     // assigned to new tenants automatically

    // Resource → limit spec. See file header for shape.
    limits: { type: 'json', default: '{}' },

    // Free-form metadata: billing plan id, monthly price, marketing copy.
    metadata: { type: 'json' },
  }

  static indexes = [
    { columns: ['code'], unique: true, name: 'uq_tenant_quota_plans_code' },
    { columns: ['isActive'] },
    { columns: ['isDefault'] },
  ]
}
