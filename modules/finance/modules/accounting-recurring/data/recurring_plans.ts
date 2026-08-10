/**
 * Sample subscription plan templates — example shapes for SaaS,
 * utility-style, and usage-based billing. Tenants customise per their
 * product catalog. noupdate=true so admin edits aren't overwritten.
 */
export default {
  model: 'acc_recurring_plans',
  noupdate: true,
  records: [
    { xmlid: 'rec.plan_starter_monthly',   code: 'starter_monthly',   name: 'Starter — monthly', description: 'Entry tier billed monthly.',                            planKind: 'saas_subscription',     billingCadence: 'monthly',   trialDays: 14, currencyCode: 'USD', basePrice: 49,   setupFee: 0,   taxIncluded: false, proRatePolicy: 'pro_rate_first_period', gracePeriodDays: 7,  autoRenew: true, isActive: true },
    { xmlid: 'rec.plan_starter_annual',    code: 'starter_annual',    name: 'Starter — annual',  description: 'Entry tier billed annually with 20% discount.',         planKind: 'saas_subscription',     billingCadence: 'annual',    trialDays: 14, currencyCode: 'USD', basePrice: 470,  setupFee: 0,   taxIncluded: false, proRatePolicy: 'no_pro_rate',          gracePeriodDays: 30, autoRenew: true, isActive: true },
    { xmlid: 'rec.plan_pro_monthly',       code: 'pro_monthly',       name: 'Professional — monthly', description: 'Mid tier billed monthly.',                         planKind: 'saas_subscription',     billingCadence: 'monthly',   trialDays: 14, currencyCode: 'USD', basePrice: 149,  setupFee: 0,   taxIncluded: false, autoRenew: true, isActive: true },
    { xmlid: 'rec.plan_pro_annual',        code: 'pro_annual',        name: 'Professional — annual',  description: 'Mid tier billed annually with 20% discount.',       planKind: 'saas_subscription',     billingCadence: 'annual',    trialDays: 14, currencyCode: 'USD', basePrice: 1430, setupFee: 0,   taxIncluded: false, autoRenew: true, isActive: true },
    { xmlid: 'rec.plan_enterprise',        code: 'enterprise',        name: 'Enterprise',         description: 'Custom contract — negotiated pricing.',                planKind: 'saas_subscription',     billingCadence: 'annual',    currencyCode: 'USD', basePrice: 0,    setupFee: 0,   taxIncluded: false, autoRenew: false, isActive: true },
    { xmlid: 'rec.plan_usage_metered',     code: 'usage_metered',     name: 'Usage-metered',      description: 'Pay-as-you-go billed against usage events.',            planKind: 'usage_based',           billingCadence: 'monthly',   currencyCode: 'USD', basePrice: 0,    setupFee: 0,   taxIncluded: false, autoRenew: true, isActive: true },
    { xmlid: 'rec.plan_support_renewal',   code: 'support_renewal',   name: 'Annual support renewal', description: 'Pure renewal — no new licences.',                  planKind: 'maintenance_support',   billingCadence: 'annual',    currencyCode: 'USD', basePrice: 5000, setupFee: 0,   taxIncluded: false, autoRenew: true, isActive: true },
  ],
}
