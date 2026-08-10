import { BaseModel, Model } from '@buildlish/core'

/**
 * TenantQuotaAssignment — maps a tenant to its current plan + any
 * per-tenant overrides on top.
 *
 * `overrides` follows the same shape as TenantQuotaPlan.limits but
 * is shallow-merged ON TOP of the plan. A tenant on the "pro" plan
 * with `overrides: { "users.seats": { amount: 50 } }` gets 50 seats
 * even though pro's default is 25. Set an override to `null` to
 * explicitly remove a limit (useful for trial perks).
 *
 * `effectiveLimits` is denormalised at write time — cheap to compute,
 * saves a JOIN on every quota check. QuotaService.assignPlan() runs
 * the merge.
 *
 * Multi-tenant: this table IS the tenant↔plan map, so it's
 * intentionally NOT multiTenant-scoped. Each row IS a tenant; the
 * tenantId column is the natural key.
 */
@Model({
  tableName: 'tenant_quota_assignments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class TenantQuotaAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    tenantId: { type: 'uuid', required: true },
    planId: { type: 'uuid', required: true, reference: { table: 'tenant_quota_plans', field: 'id', onDelete: 'RESTRICT' } },
    planCode: { type: 'string', length: 80 },       // denormalised — drop a JOIN

    // Per-tenant overrides; shallow-merged onto plan.limits.
    overrides: { type: 'json' },
    // Merged result; refreshed by QuotaService whenever assignment changes.
    effectiveLimits: { type: 'json', default: '{}' },

    // Status flags
    isActive: { type: 'boolean', default: true },
    suspendedAt: { type: 'timestamptz' },             // if set, ALL quotas treated as 0
    suspendedReason: { type: 'string', length: 500 },

    // Billing window — when the cycle resets. Independent of the
    // per-resource period (some resources reset monthly regardless of
    // billing cycle); this lives here for invoice generation.
    billingPeriodStart: { type: 'timestamptz' },
    billingPeriodEnd: { type: 'timestamptz' },

    metadata: { type: 'json' },
  }

  static indexes = [
    { columns: ['tenantId'], unique: true, name: 'uq_tenant_quota_assignment_tenant' },
    { columns: ['planId'] },
    { columns: ['isActive'] },
  ]
}
