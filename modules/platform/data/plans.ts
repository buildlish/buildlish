/**
 * Default subscription plans. These are config data (noupdate=false) so
 * pricing edits via migrations propagate to all installs. Customers'
 * existing subscriptions reference these by xmlid via the `plan` enum
 * value — changing the enum requires a separate migration.
 */
export default {
  model: 'platform_subscription_plan_catalog',
  noupdate: false,
  records: [
    {
      xmlid: 'platform.plan_free',
      code: 'free',
      name: 'Free',
      description: 'One workspace, one development env. Public app launcher only. Sleeps after 15 min idle.',
      unit_amount_monthly: 0,
      unit_amount_yearly: 0,
      seat_limit: 3,
      env_limit: 1,
      deploys_per_month_limit: 30,
      sequence: 10,
    },
    {
      xmlid: 'platform.plan_starter',
      code: 'starter',
      name: 'Starter',
      description: '3 environments, custom domain, scheduled tasks. Solo founders and small ops teams.',
      unit_amount_monthly: 29,
      unit_amount_yearly: 290,
      seat_limit: 5,
      env_limit: 3,
      deploys_per_month_limit: 200,
      sequence: 20,
    },
    {
      xmlid: 'platform.plan_growth',
      code: 'growth',
      name: 'Growth',
      description: 'Dedicated runtimes, audit log retention, SSO. Growing companies running production.',
      unit_amount_monthly: 99,
      unit_amount_yearly: 990,
      seat_limit: 25,
      env_limit: 10,
      deploys_per_month_limit: 1000,
      sequence: 30,
    },
    {
      xmlid: 'platform.plan_business',
      code: 'business',
      name: 'Business',
      description: 'Isolated VMs, multi-region, BYO key, priority support. SLA-backed.',
      unit_amount_monthly: 299,
      unit_amount_yearly: 2990,
      seat_limit: 100,
      env_limit: 50,
      deploys_per_month_limit: 5000,
      sequence: 40,
    },
    {
      xmlid: 'platform.plan_enterprise',
      code: 'enterprise',
      name: 'Enterprise',
      description: 'Custom contract. Dedicated success engineer, on-prem option, custom DPA.',
      unit_amount_monthly: 0,
      unit_amount_yearly: 0,
      seat_limit: 0,
      env_limit: 0,
      deploys_per_month_limit: 0,
      sequence: 50,
    },
  ],
}
