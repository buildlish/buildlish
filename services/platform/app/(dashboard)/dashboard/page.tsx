'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  FolderKanban, Users, HardDrive, Plus, ArrowRight,
  Sparkles, Palette, ExternalLink, Clock,
} from 'lucide-react'
import { apiFetch } from '@/lib/auth'

interface Project {
  id: string
  name: string
  code: string
  status: string
  userCount: number
  storageUsed: number
  createdAt: string
  lastActiveAt: string
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async () => {
    try {
      const res = await apiFetch('/api/v1/cloud_tenants?limit=50')
      const records = res.data?.records || res.data || []
      setProjects(records)
    } catch {
      // May not have projects yet
    } finally {
      setLoading(false)
    }
  }

  const activeProjects = projects.filter(p => p.status === 'active')
  const totalUsers = projects.reduce((sum, p) => sum + (p.userCount || 0), 0)
  const totalStorage = projects.reduce((sum, p) => sum + (p.storageUsed || 0), 0)

  const stats = [
    { label: 'Projects', value: projects.length, icon: FolderKanban, color: 'bg-brand-500' },
    { label: 'Team Members', value: totalUsers, icon: Users, color: 'bg-emerald-500' },
    { label: 'Storage Used', value: `${totalStorage} MB`, icon: HardDrive, color: 'bg-amber-500' },
  ]

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your projects and workspaces</p>
        </div>
        <Link href="/projects/new" className="btn-primary">
          <Plus size={16} /> New Project
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map(stat => (
          <div key={stat.label} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">{stat.label}</span>
              <div className={`w-9 h-9 ${stat.color} bg-opacity-10 rounded-lg flex items-center justify-center`}>
                <stat.icon size={18} className={stat.color.replace('bg-', 'text-')} />
              </div>
            </div>
            <p className="text-3xl font-bold">{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/projects/new?method=ai"
          className="group flex items-center gap-4 bg-gradient-to-r from-brand-600 to-purple-600 rounded-xl p-6 text-white hover:shadow-lg transition-shadow"
        >
          <div className="w-12 h-12 bg-white/20 rounded-xl flex items-center justify-center">
            <Sparkles size={24} />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg">Build with AI</h3>
            <p className="text-white/70 text-sm">Describe your app in plain language and let AI build it</p>
          </div>
          <ArrowRight size={20} className="opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>

        <Link
          href="/projects/new?method=maker"
          className="group flex items-center gap-4 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-6 hover:border-brand-300 transition-colors"
        >
          <div className="w-12 h-12 bg-brand-50 dark:bg-brand-950 rounded-xl flex items-center justify-center">
            <Palette size={24} className="text-brand-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg">Visual Maker</h3>
            <p className="text-gray-500 text-sm">Drag-and-drop builder for models, views, and workflows</p>
          </div>
          <ArrowRight size={20} className="text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
        </Link>
      </div>

      {/* Recent Projects */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Recent Projects</h2>
          <Link href="/projects" className="text-sm text-brand-600 hover:underline">View all</Link>
        </div>

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin h-7 w-7 border-4 border-brand-500 border-t-transparent rounded-full" />
          </div>
        ) : projects.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-12 text-center">
            <FolderKanban size={48} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium mb-2">No projects yet</h3>
            <p className="text-gray-400 text-sm mb-6">Create your first project to get started</p>
            <Link href="/projects/new" className="btn-primary">
              <Plus size={16} /> Create Project
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 6).map(project => (
              <Link
                key={project.id}
                href={`/projects/${project.id}`}
                className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5 hover:border-brand-300 dark:hover:border-brand-700 transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-semibold group-hover:text-brand-600 transition-colors">{project.name}</h3>
                    <p className="text-xs text-gray-400 font-mono">{project.code}</p>
                  </div>
                  <StatusBadge status={project.status} />
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <span className="flex items-center gap-1"><Users size={12} /> {project.userCount || 0}</span>
                  <span className="flex items-center gap-1"><HardDrive size={12} /> {project.storageUsed || 0} MB</span>
                  {project.lastActiveAt && (
                    <span className="flex items-center gap-1"><Clock size={12} /> {new Date(project.lastActiveAt).toLocaleDateString()}</span>
                  )}
                </div>
                <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800">
                  <span className="text-xs text-brand-600 flex items-center gap-1 group-hover:underline">
                    Open workspace <ExternalLink size={12} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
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
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${styles[status] || 'bg-gray-100 text-gray-500'}`}>
      {status}
    </span>
  )
}
