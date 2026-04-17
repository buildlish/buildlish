'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, ExternalLink, Users, HardDrive, Package,
  Settings, BarChart3, RefreshCw, Play, Pause, Loader2,
  Clock, Globe, CreditCard,
} from 'lucide-react'
import { apiFetch } from '@/lib/auth'

type Tab = 'overview' | 'modules' | 'users' | 'settings'

export default function ProjectDetailPage() {
  const { id } = useParams()
  const [project, setProject] = useState<any>(null)
  const [modules, setModules] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [actionLoading, setActionLoading] = useState(false)

  useEffect(() => { load() }, [id])

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/v1/cloud_tenants/${id}`)
      setProject(res.data || res)

      // Try to load modules
      try {
        const modRes = await apiFetch('/api/modules')
        setModules(modRes.data || modRes.modules || [])
      } catch {}
    } catch {}
    setLoading(false)
  }

  const runAction = async (action: string) => {
    setActionLoading(true)
    try {
      await apiFetch(`/api/v1/cloud_tenants/action/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ids: [id] }),
      })
      await load()
    } catch (err: any) {
      alert(err.message)
    }
    setActionLoading(false)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="animate-spin h-8 w-8 border-4 border-brand-500 border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="p-8 text-center">
        <p className="text-gray-500">Project not found</p>
        <Link href="/projects" className="text-brand-600 hover:underline text-sm mt-2 inline-block">Back to projects</Link>
      </div>
    )
  }

  const tabs: { id: Tab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'modules', label: 'Modules', icon: Package },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/projects" className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold">{project.name}</h1>
              <StatusBadge status={project.status} />
            </div>
            <p className="text-sm text-gray-400 font-mono mt-0.5">{project.code}.buildlish.com</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {project.status === 'active' && (
            <a
              href={`https://${project.code}.buildlish.com`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-primary"
            >
              <ExternalLink size={16} /> Open Workspace
            </a>
          )}
          {project.status === 'pending' && (
            <button onClick={() => runAction('provision')} disabled={actionLoading} className="btn-primary">
              {actionLoading ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Provision
            </button>
          )}
          {project.status === 'active' && (
            <button onClick={() => runAction('refresh_stats')} disabled={actionLoading} className="btn-outline">
              <RefreshCw size={16} /> Refresh
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-gray-500 hover:text-gray-900'
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'overview' && <OverviewTab project={project} />}
      {activeTab === 'modules' && <ModulesTab modules={modules} projectStatus={project.status} />}
      {activeTab === 'users' && <UsersTab project={project} />}
      {activeTab === 'settings' && <SettingsTab project={project} onRefresh={load} />}
    </div>
  )
}

function OverviewTab({ project }: { project: any }) {
  const stats = [
    { label: 'Users', value: project.userCount || 0, icon: Users, color: 'text-brand-500' },
    { label: 'Storage', value: `${project.storageUsed || 0} MB`, icon: HardDrive, color: 'text-emerald-500' },
    { label: 'Status', value: project.status, icon: Globe, color: 'text-amber-500' },
  ]

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map(s => (
          <div key={s.label} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
            <div className="flex items-center gap-3 mb-2">
              <s.icon size={18} className={s.color} />
              <span className="text-sm text-gray-500">{s.label}</span>
            </div>
            <p className="text-2xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
          <h3 className="font-semibold mb-4">Project Details</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Owner</dt>
              <dd className="font-medium">{project.ownerName || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Email</dt>
              <dd className="font-medium">{project.ownerEmail || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Company</dt>
              <dd className="font-medium">{project.companyName || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Database</dt>
              <dd className="font-mono text-xs">{project.databaseName || 'Not provisioned'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Created</dt>
              <dd>{project.createdAt ? new Date(project.createdAt).toLocaleDateString() : '—'}</dd>
            </div>
            {project.lastActiveAt && (
              <div className="flex justify-between">
                <dt className="text-gray-500">Last Active</dt>
                <dd>{new Date(project.lastActiveAt).toLocaleDateString()}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
          <h3 className="font-semibold mb-4">Quick Actions</h3>
          <div className="space-y-2">
            {project.status === 'active' && (
              <a
                href={`https://${project.code}.buildlish.com`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <ExternalLink size={18} className="text-brand-500" />
                <div>
                  <p className="text-sm font-medium">Open Workspace</p>
                  <p className="text-xs text-gray-400">{project.code}.buildlish.com</p>
                </div>
              </a>
            )}
            <Link
              href={`/billing`}
              className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
            >
              <CreditCard size={18} className="text-emerald-500" />
              <div>
                <p className="text-sm font-medium">Manage Billing</p>
                <p className="text-xs text-gray-400">View subscription and invoices</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

function ModulesTab({ modules, projectStatus }: { modules: any[]; projectStatus: string }) {
  const installed = modules.filter(m => m.status === 'installed')
  const available = modules.filter(m => m.status !== 'installed')

  return (
    <div className="space-y-6">
      {projectStatus !== 'active' && (
        <div className="bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 px-4 py-3 rounded-lg text-sm">
          Project must be active to manage modules.
        </div>
      )}

      <div>
        <h3 className="font-semibold mb-3">Installed Modules ({installed.length})</h3>
        {installed.length === 0 ? (
          <p className="text-sm text-gray-400">No modules installed yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {installed.map(m => (
              <div key={m.id || m.code} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-50 dark:bg-brand-950 rounded-lg flex items-center justify-center text-lg">
                    {m.icon || '📦'}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.version || '1.0.0'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="font-semibold mb-3">Available Modules ({available.length})</h3>
        {available.length === 0 ? (
          <p className="text-sm text-gray-400">All modules are installed.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {available.map(m => (
              <div key={m.id || m.code} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center text-lg">
                    {m.icon || '📦'}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{m.name}</p>
                    <p className="text-xs text-gray-400">{m.description?.slice(0, 50) || m.category}</p>
                  </div>
                </div>
                <button className="text-xs text-brand-600 font-medium hover:underline">Install</button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

function UsersTab({ project }: { project: any }) {
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-8 text-center">
      <Users size={48} className="text-gray-300 mx-auto mb-4" />
      <h3 className="text-lg font-medium mb-2">Team Members</h3>
      <p className="text-gray-400 text-sm mb-4">
        {project.userCount || 0} user(s) in this workspace.
        Manage team members from within the workspace.
      </p>
      {project.status === 'active' && (
        <a
          href={`https://${project.code}.buildlish.com`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary"
        >
          <ExternalLink size={16} /> Manage in Workspace
        </a>
      )}
    </div>
  )
}

function SettingsTab({ project, onRefresh }: { project: any; onRefresh: () => void }) {
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    name: project.name || '',
    domain: project.domain || '',
    notes: project.notes || '',
  })

  const handleSave = async () => {
    setSaving(true)
    try {
      await apiFetch(`/api/v1/cloud_tenants/${project.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      })
      onRefresh()
    } catch (err: any) {
      alert(err.message)
    }
    setSaving(false)
  }

  return (
    <div className="max-w-xl space-y-6">
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 space-y-5">
        <h3 className="font-semibold">General Settings</h3>

        <div>
          <label className="block text-sm font-medium mb-1.5">Project Name</label>
          <input
            value={form.name}
            onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
            className="input"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">Custom Domain</label>
          <input
            value={form.domain}
            onChange={e => setForm(prev => ({ ...prev, domain: e.target.value }))}
            className="input"
            placeholder="app.yourdomain.com"
          />
          <p className="text-xs text-gray-400 mt-1">Point a CNAME record to {project.code}.buildlish.com</p>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5">Notes</label>
          <textarea
            value={form.notes}
            onChange={e => setForm(prev => ({ ...prev, notes: e.target.value }))}
            rows={3}
            className="input resize-none"
          />
        </div>

        <div className="flex justify-end">
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            {saving ? <Loader2 size={16} className="animate-spin" /> : null}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      <div className="bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30 rounded-xl p-6">
        <h3 className="font-semibold text-red-700 dark:text-red-400 mb-2">Danger Zone</h3>
        <p className="text-sm text-red-600/70 dark:text-red-400/70 mb-4">
          Suspending will block all access. Deleting will permanently remove the database.
        </p>
        <div className="flex gap-3">
          {project.status === 'active' && (
            <button className="px-4 py-2 text-sm border border-red-300 dark:border-red-800 text-red-600 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors">
              Suspend Project
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    pending: 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
    provisioning: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    suspended: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  }
  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${styles[status] || 'bg-gray-100 text-gray-500'}`}>
      {status}
    </span>
  )
}
