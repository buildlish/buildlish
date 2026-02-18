import React, { useEffect, useState } from 'react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Search } from 'lucide-react'
import * as LucideIcons from 'lucide-react'

interface AppListProps {
  token: string
}

function getIconComponent(iconName?: string): React.ElementType {
  if (!iconName) return LucideIcons.Box
  const pascalName = iconName
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('')
  return (LucideIcons as any)[pascalName] || LucideIcons.Box
}

export const AppList: React.FC<AppListProps> = ({ token }) => {
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)

  useEffect(() => {
    const fetchApps = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/data/apps?limit=100', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })
        if (response.ok) {
          const result = await response.json()
          const appData: AppItem[] = (result.data || []).map((a: any) => ({
            id: a.id,
            name: a.name,
            code: a.code,
            description: a.description,
            icon: a.icon,
            color: a.color,
            category: a.category,
            module: a.module,
            sequence: a.sequence || 10,
            status: a.status || 'active',
          }))
          appData.sort((a, b) => a.sequence - b.sequence)
          setApps(appData)
        }
      } catch (e) {
        console.error('Failed to fetch apps:', e)
      } finally {
        setLoading(false)
      }
    }

    fetchApps()
  }, [token])

  const activeApps = apps.filter((a) => a.status === 'active')
  const filtered = search
    ? activeApps.filter(
        (a) =>
          a.name.toLowerCase().includes(search.toLowerCase()) ||
          a.category?.toLowerCase().includes(search.toLowerCase())
      )
    : activeApps

  // Group apps by category
  const grouped = new Map<string, AppItem[]>()
  for (const app of filtered) {
    const cat = app.category || ''
    if (!grouped.has(cat)) grouped.set(cat, [])
    grouped.get(cat)!.push(app)
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center min-h-full bg-background px-4 py-12">
        <Skeleton className="h-10 w-full max-w-md mb-10" />
        <div className="w-full max-w-5xl grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center min-h-full bg-background px-4 py-12">
      {/* Search */}
      <div className="w-full max-w-md mb-10">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search apps..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* App grid grouped by category */}
      <div className="w-full max-w-5xl space-y-10">
        {Array.from(grouped.entries()).map(([category, categoryApps]) => (
          <div key={category || '__uncategorized'}>
            {category && (
              <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4 px-1">
                {category}
              </h3>
            )}
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-4">
              {categoryApps.map((app) => {
                const Icon = getIconComponent(app.icon)
                return (
                  <button
                    key={app.id}
                    onClick={() => navigateToApp(app.code)}
                    className="group flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-accent hover:shadow-md transition-all duration-200 cursor-pointer"
                  >
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-xl transition-transform group-hover:scale-110"
                      style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
                    >
                      <Icon className="h-7 w-7 text-white" />
                    </div>
                    <span className="text-xs font-medium text-center text-foreground leading-tight">
                      {app.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="text-center py-16 text-muted-foreground">
            {search ? 'No apps match your search' : 'No apps installed'}
          </div>
        )}
      </div>
    </div>
  )
}
