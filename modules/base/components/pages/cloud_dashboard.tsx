import React, { useEffect, useState } from 'react'
import type { PageProps } from '../../../web/lib/pageRegistry'

interface TenantStats {
  total: number
  active: number
  pending: number
  suspended: number
}

interface PlanStats {
  name: string
  tenantCount: number
  revenue: number
}

export default function CloudDashboard({ token }: PageProps) {
  const [stats, setStats] = useState<TenantStats>({ total: 0, active: 0, pending: 0, suspended: 0 })
  const [planStats, setPlanStats] = useState<PlanStats[]>([])
  const [recentTenants, setRecentTenants] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    setLoading(true)
    try {
      const headers: Record<string, string> = { Authorization: `Bearer ${token}` }

      // Fetch tenants
      const tenantsRes = await fetch('/api/v1/cloud_tenants?limit=100', { headers })
      const tenantsData = await tenantsRes.json()
      const tenants = tenantsData.data?.records || tenantsData.data || []

      const active = tenants.filter((t: any) => t.status === 'active').length
      const pending = tenants.filter((t: any) => t.status === 'pending').length
      const suspended = tenants.filter((t: any) => t.status === 'suspended').length
      setStats({ total: tenants.length, active, pending, suspended })

      // Recent tenants (last 5)
      setRecentTenants(tenants.slice(0, 5))

      // Fetch plans
      const plansRes = await fetch('/api/v1/cloud_plans?limit=50', { headers })
      const plansData = await plansRes.json()
      const plans = plansData.data?.records || plansData.data || []

      // Fetch subscriptions
      const subsRes = await fetch('/api/v1/cloud_subscriptions?limit=500', { headers })
      const subsData = await subsRes.json()
      const subs = subsData.data?.records || subsData.data || []

      const pStats: PlanStats[] = plans.map((plan: any) => {
        const planSubs = subs.filter((s: any) => s.planId === plan.id && s.status === 'active')
        return {
          name: plan.name,
          tenantCount: planSubs.length,
          revenue: planSubs.reduce((sum: number, s: any) => sum + parseFloat(s.amount || 0), 0),
        }
      })
      setPlanStats(pStats)
    } catch (err) {
      console.error('Failed to load cloud dashboard:', err)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    )
  }

  const statCards = [
    { label: 'Total Tenants', value: stats.total, color: 'bg-blue-500' },
    { label: 'Active', value: stats.active, color: 'bg-green-500' },
    { label: 'Pending', value: stats.pending, color: 'bg-yellow-500' },
    { label: 'Suspended', value: stats.suspended, color: 'bg-red-500' },
  ]

  const totalMRR = planStats.reduce((sum, p) => sum + p.revenue, 0)

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Cloud Dashboard</h1>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
        >
          Refresh
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.label} className="bg-card border rounded-lg p-4">
            <div className="flex items-center gap-3">
              <div className={`w-3 h-3 rounded-full ${card.color}`} />
              <span className="text-sm text-muted-foreground">{card.label}</span>
            </div>
            <p className="text-3xl font-bold mt-2">{card.value}</p>
          </div>
        ))}
      </div>

      {/* MRR Card */}
      <div className="bg-card border rounded-lg p-4">
        <h3 className="text-sm text-muted-foreground">Monthly Recurring Revenue (MRR)</h3>
        <p className="text-3xl font-bold mt-1">${totalMRR.toFixed(2)}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plan Breakdown */}
        <div className="bg-card border rounded-lg p-4">
          <h3 className="font-semibold mb-3">Plan Distribution</h3>
          <div className="space-y-2">
            {planStats.map((plan) => (
              <div key={plan.name} className="flex items-center justify-between py-2 border-b last:border-0">
                <span className="font-medium">{plan.name}</span>
                <div className="flex gap-4 text-sm text-muted-foreground">
                  <span>{plan.tenantCount} tenants</span>
                  <span>${plan.revenue.toFixed(2)}/mo</span>
                </div>
              </div>
            ))}
            {planStats.length === 0 && (
              <p className="text-sm text-muted-foreground">No plans configured yet</p>
            )}
          </div>
        </div>

        {/* Recent Tenants */}
        <div className="bg-card border rounded-lg p-4">
          <h3 className="font-semibold mb-3">Recent Tenants</h3>
          <div className="space-y-2">
            {recentTenants.map((tenant) => (
              <div key={tenant.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div>
                  <p className="font-medium">{tenant.name}</p>
                  <p className="text-xs text-muted-foreground">{tenant.code} &middot; {tenant.ownerEmail || 'No email'}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  tenant.status === 'active' ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' :
                  tenant.status === 'pending' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' :
                  'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300'
                }`}>
                  {tenant.status}
                </span>
              </div>
            ))}
            {recentTenants.length === 0 && (
              <p className="text-sm text-muted-foreground">No tenants yet</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
