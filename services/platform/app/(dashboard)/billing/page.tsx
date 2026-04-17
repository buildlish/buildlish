'use client'

import { useEffect, useState } from 'react'
import {
  CreditCard, ArrowUpRight, Check, Loader2, Crown,
  Calendar, DollarSign,
} from 'lucide-react'
import { apiFetch } from '@/lib/auth'

export default function BillingPage() {
  const [subscription, setSubscription] = useState<any>(null)
  const [plans, setPlans] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadBilling()
  }, [])

  const loadBilling = async () => {
    try {
      const [subRes, plansRes] = await Promise.all([
        apiFetch('/api/billing/subscription').catch(() => ({ data: null })),
        apiFetch('/api/plans').catch(() => ({ data: [] })),
      ])
      setSubscription(subRes.data)
      setPlans((plansRes.data || []).filter((p: any) => !p.isTrial))
    } catch {}
    setLoading(false)
  }

  const handleUpgrade = async (planCode: string) => {
    try {
      const res = await apiFetch('/api/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ planCode, billingCycle: 'monthly' }),
      })
      if (res.data?.url) {
        window.location.href = res.data.url
      }
    } catch (err: any) {
      alert(err.message)
    }
  }

  const handleManageBilling = async () => {
    try {
      const res = await apiFetch('/api/billing/portal', { method: 'POST' })
      if (res.data?.url) {
        window.location.href = res.data.url
      }
    } catch (err: any) {
      alert(err.message || 'Unable to open billing portal. Please configure Stripe.')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 size={32} className="animate-spin text-brand-500" />
      </div>
    )
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Billing & Subscription</h1>
        <p className="text-gray-500 text-sm mt-1">Manage your plan, billing, and invoices</p>
      </div>

      {/* Current Subscription */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-gray-800">
          <h2 className="font-semibold flex items-center gap-2">
            <Crown size={18} className="text-amber-500" />
            Current Plan
          </h2>
        </div>
        <div className="p-6">
          {subscription ? (
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-2xl font-bold">{subscription.plan?.name || 'Free'}</h3>
                  <StatusBadge status={subscription.status} />
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <DollarSign size={14} />
                    ${subscription.amount || 0}/{subscription.billingCycle || 'month'}
                  </span>
                  {subscription.trialEndsAt && (
                    <span className="flex items-center gap-1">
                      <Calendar size={14} />
                      Trial ends {new Date(subscription.trialEndsAt).toLocaleDateString()}
                    </span>
                  )}
                  {subscription.nextPaymentAt && (
                    <span className="flex items-center gap-1">
                      <Calendar size={14} />
                      Next payment {new Date(subscription.nextPaymentAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {subscription.plan && (
                  <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
                    <span>{subscription.plan.maxUsers} users</span>
                    <span>{subscription.plan.maxStorage >= 1024 ? `${subscription.plan.maxStorage / 1024} GB` : `${subscription.plan.maxStorage} MB`} storage</span>
                    <span>{subscription.plan.maxModules >= 999 ? 'Unlimited' : subscription.plan.maxModules} modules</span>
                  </div>
                )}
              </div>
              <button onClick={handleManageBilling} className="btn-outline">
                <CreditCard size={16} /> Manage Billing
              </button>
            </div>
          ) : (
            <div className="text-center py-8">
              <CreditCard size={48} className="text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 mb-2">No active subscription</p>
              <p className="text-sm text-gray-400">Choose a plan below to get started</p>
            </div>
          )}
        </div>
      </div>

      {/* Available Plans */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Available Plans</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map(plan => {
            const isCurrent = subscription?.plan?.code === plan.code
            return (
              <div
                key={plan.code}
                className={`bg-white dark:bg-gray-900 border rounded-xl p-6 ${
                  isCurrent ? 'border-brand-500' : 'border-gray-200 dark:border-gray-800'
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-lg">{plan.name}</h3>
                  {isCurrent && (
                    <span className="text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full font-medium">Current</span>
                  )}
                </div>
                <p className="text-3xl font-bold mb-1">${Math.round(plan.monthlyPrice)}<span className="text-sm text-gray-400 font-normal">/mo</span></p>
                <p className="text-xs text-gray-400 mb-4">{plan.maxUsers} users, {plan.maxStorage >= 1024 ? `${plan.maxStorage / 1024} GB` : `${plan.maxStorage} MB`}</p>

                <ul className="space-y-2 mb-6">
                  {(plan.features || []).map((f: string) => (
                    <li key={f} className="flex items-center gap-2 text-sm text-gray-500">
                      <Check size={14} className="text-green-500" /> {f}
                    </li>
                  ))}
                </ul>

                {isCurrent ? (
                  <button disabled className="btn-outline w-full opacity-50 cursor-not-allowed">Current Plan</button>
                ) : (
                  <button
                    onClick={() => handleUpgrade(plan.code)}
                    className={plan.monthlyPrice === 0 ? 'btn-outline w-full' : 'btn-primary w-full'}
                  >
                    {plan.monthlyPrice === 0 ? 'Downgrade' : 'Upgrade'} <ArrowUpRight size={14} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-700',
    trial: 'bg-blue-50 text-blue-700',
    past_due: 'bg-amber-50 text-amber-700',
    cancelled: 'bg-red-50 text-red-700',
  }
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] || 'bg-gray-100 text-gray-500'}`}>
      {status}
    </span>
  )
}
