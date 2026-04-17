'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Plus, Search, Users, HardDrive, ExternalLink,
  FolderKanban, MoreVertical, Play, Pause, RefreshCw,
} from 'lucide-react'
import { apiFetch } from '@/lib/auth'

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [actionMenu, setActionMenu] = useState<string | null>(null)

  useEffect(() => { load() }, [])

  const load = async () => {
    setLoading(true)
    try {
      const res = await apiFetch('/api/v1/cloud_tenants?limit=200')
      setProjects(res.data?.records || res.data || [])
    } catch {}
    setLoading(false)
  }

  const runAction = async (action: string, id: string) => {
    setActionMenu(null)
    try {
      await apiFetch(`/api/v1/cloud_tenants/action/${action}`, {
        method: 'POST',
        body: JSON.stringify({ ids: [id] }),
      })
      await load()
    } catch (err: any) {
      alert(err.message)
    }
  }

  const filtered = projects.filter(p => {
    if (filter !== 'all' && p.status !== filter) return false
    if (search) {
      const q = search.toLowerCase()
      return p.name?.toLowerCase().includes(q) || p.code?.toLowerCase().includes(q)
    }
    return true
  })

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-gray-500 text-sm mt-1">{projects.length} total projects</p>
        </div>
        <Link href="/projects/new" className="btn-primary">
          <Plus size={16} /> New Project
        </Link>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="input !pl-9"
          />
        </div>
        <div className="flex gap-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg p-1">
          {['all', 'active', 'pending', 'suspended'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filter === f ? 'bg-brand-600 text-white' : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Projects Grid */}
      {loading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin h-7 w-7 border-4 border-brand-500 border-t-transparent rounded-full" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-16 text-center">
          <FolderKanban size={48} className="text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">
            {search ? 'No projects found' : 'No projects yet'}
          </h3>
          <p className="text-gray-400 text-sm mb-6">
            {search ? 'Try a different search term' : 'Create your first project to start building'}
          </p>
          {!search && (
            <Link href="/projects/new" className="btn-primary">
              <Plus size={16} /> Create Project
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(project => (
            <div key={project.id} className="relative bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden hover:border-brand-300 dark:hover:border-brand-700 transition-colors group">
              <Link href={`/projects/${project.id}`} className="block p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold group-hover:text-brand-600 transition-colors">{project.name}</h3>
                    <p className="text-xs text-gray-400 font-mono mt-0.5">{project.code}.buildlish.com</p>
                  </div>
                  <StatusBadge status={project.status} />
                </div>

                <p className="text-sm text-gray-500 mb-4 line-clamp-2">
                  {project.companyName || 'No company set'}
                </p>

                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><Users size={12} /> {project.userCount || 0} users</span>
                  <span className="flex items-center gap-1"><HardDrive size={12} /> {project.storageUsed || 0} MB</span>
                </div>
              </Link>

              <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-900/50">
                {project.status === 'active' ? (
                  <a
                    href={`https://${project.code}.buildlish.com`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-brand-600 flex items-center gap-1 hover:underline"
                  >
                    Open workspace <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="text-xs text-gray-400">{project.status}</span>
                )}

                <div className="relative">
                  <button
                    onClick={(e) => { e.preventDefault(); setActionMenu(actionMenu === project.id ? null : project.id) }}
                    className="p-1.5 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-md"
                  >
                    <MoreVertical size={14} className="text-gray-400" />
                  </button>
                  {actionMenu === project.id && (
                    <div className="absolute right-0 bottom-full mb-1 z-20 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-1 w-40">
                      {project.status === 'pending' && (
                        <ActionBtn icon={Play} label="Provision" onClick={() => runAction('provision', project.id)} />
                      )}
                      {project.status === 'active' && (
                        <>
                          <ActionBtn icon={Pause} label="Suspend" onClick={() => runAction('suspend', project.id)} />
                          <ActionBtn icon={RefreshCw} label="Refresh Stats" onClick={() => runAction('refresh_stats', project.id)} />
                        </>
                      )}
                      {project.status === 'suspended' && (
                        <ActionBtn icon={Play} label="Reactivate" onClick={() => runAction('activate', project.id)} />
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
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
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] || 'bg-gray-100 text-gray-500'}`}>
      {status}
    </span>
  )
}

function ActionBtn({ icon: Icon, label, onClick }: { icon: any; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-700 text-left">
      <Icon size={14} className="text-gray-400" />
      {label}
    </button>
  )
}
