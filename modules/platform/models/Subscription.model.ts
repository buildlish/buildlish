import { BaseModel, Model } from '@buildlish/core'

/**
 * Subscription — the active plan a workspace is paying for.
 *
 * One row per active subscription. History stays in the table (older rows
 * with status = canceled / past_due) so finance + product can analyse
 * churn without a separate ledger.
 *
 * `plan` mirrors Workspace.plan but is authoritative for billing — the
 * Workspace value is a fast-read denormalisation kept in sync via webhook.
 */
@Model({
  tableName: 'platform_subscriptions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Subscription extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    billingAccountId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_billing_accounts', field: 'id', onDelete: 'CASCADE' },
    },

    plan: {
      type: 'enum',
      enumName: 'platform_subscription_plan_enum',
      enum: ['free', 'starter', 'growth', 'business', 'enterprise'],
      required: true,
    },

    provider: {
      type: 'enum',
      enumName: 'platform_subscription_provider_enum',
      enum: ['stripe', 'paddle', 'manual'],
      default: 'stripe',
      required: true,
    },
    providerSubscriptionId: { type: 'string', length: 120 },

    status: {
      type: 'enum',
      enumName: 'platform_subscription_status_enum',
      enum: ['trialing', 'active', 'past_due', 'canceled', 'paused', 'incomplete'],
      default: 'trialing',
      required: true,
    },

    interval: {
      type: 'enum',
      enumName: 'platform_subscription_interval_enum',
      enum: ['monthly', 'yearly'],
      default: 'monthly',
      required: true,
    },

    unitAmount: { type: 'decimal', precision: 12, scale: 2, help: 'Base recurring price per period in `currency`.' },
    currency: { type: 'string', length: 3, default: 'USD' },

    trialEndsAt: { type: 'timestamptz' },
    currentPeriodStart: { type: 'timestamptz' },
    currentPeriodEnd: { type: 'timestamptz' },
    cancelAt: { type: 'timestamptz' },
    canceledAt: { type: 'timestamptz' },

    seatLimit: { type: 'integer' },
    envLimit: { type: 'integer' },
    deploysPerMonthLimit: { type: 'integer' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['billingAccountId'] },
    { columns: ['status'] },
    { columns: ['providerSubscriptionId'] },
  ]
}
