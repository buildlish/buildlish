import React, { useEffect, useState, useCallback } from 'react'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Search, GripVertical } from 'lucide-react'
import * as LucideIcons from 'lucide-react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import { useTranslation } from '@/lib/i18n'

interface AppLauncherProps {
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

export const AppLauncher: React.FC<AppLauncherProps> = ({ token }) => {
  const { t } = useTranslation()

  // Try conventional i18n key `{code}.app.name`, fall back to raw name
  const appName = (app: AppItem) => {
    const key = `${app.code}.app.name`
    const result = t(key)
    // If t() returned the stripped fallback ('name'), use the raw DB name
    return result === 'name' ? app.name : result
  }
  const appDesc = (app: AppItem) => {
    const key = `${app.code}.app.description`
    const result = t(key)
    return result === 'description' ? (app.description || '') : result
  }

  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)

  useEffect(() => {
    if (apps.length > 0) {
      setLoading(false)
      return
    }
    const fetchApps = async (retries = 8) => {
      try {
        const domain = JSON.stringify([['status','=','installed'],['isActive','=',true],['icon','!=',null]])
        const response = await fetch(`/api/v1/modules?limit=100&domain=${encodeURIComponent(domain)}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })
        // Server still starting — retry after a short delay
        if ((response.status === 503 || response.status === 404) && retries > 0) {
          setTimeout(() => fetchApps(retries - 1), 3000)
          return
        }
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
            module: a.code,
            sequence: a.sequence || 10,
            status: 'active',
          }))
          appData.sort((a, b) => a.sequence - b.sequence)
          setApps(appData)
        }
      } catch (e) {
        // Network error (server restarting) — retry
        if (retries > 0) {
          setTimeout(() => fetchApps(retries - 1), 3000)
          return
        }
        console.error('Failed to fetch apps:', e)
      } finally {
        setLoading(false)
      }
    }

    fetchApps()
  }, [token, apps.length])

  const activeApps = apps.filter((a) => a.status === 'active')
  const filtered = search
    ? activeApps.filter(
        (a) =>
          appName(a).toLowerCase().includes(search.toLowerCase()) ||
          a.name.toLowerCase().includes(search.toLowerCase()) ||
          a.category?.toLowerCase().includes(search.toLowerCase())
      )
    : activeApps

  const onDragEnd = useCallback(
    (result: DropResult) => {
      if (!result.destination || result.source.index === result.destination.index) return
      if (search) return // Don't reorder while searching

      const reordered = Array.from(activeApps)
      const [moved] = reordered.splice(result.source.index, 1)
      if (!moved) return
      reordered.splice(result.destination.index, 0, moved)

      // Update sequences
      const updated = reordered.map((app, idx) => ({ ...app, sequence: (idx + 1) * 10 }))

      // Merge back with inactive apps
      const inactive = apps.filter((a) => a.status !== 'active')
      setApps([...updated, ...inactive])

      // Persist to backend
      for (const app of updated) {
        fetch(`/api/data/modules/${app.id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ sequence: app.sequence }),
        }).catch(() => {})
      }
    },
    [activeApps, apps, search, token, setApps]
  )

  if (loading) {
    return (
      <div className="flex flex-col items-center min-h-full bg-background px-[--page-padding-x] md:px-[--page-padding-x-md] py-12">
        <Skeleton className="h-10 w-full max-w-md mb-10" />
        <div className="w-full max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-28 rounded-lg" />
          ))}
        </div>
      </div>
    )
  }

  const isDragDisabled = !!search

  return (
    <div className="flex flex-col items-center min-h-full bg-background px-[--page-padding-x] md:px-[--page-padding-x-md] py-16">
      {/* Search */}
      <div className="w-full max-w-lg mb-12 animate-fade-in">
        <div className="relative">
          <Search className="absolute start-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('base.app.search_apps')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-10 h-11 text-base rounded-xl bg-card shadow-sm border-border/50"
            aria-label={t('base.app.search_apps')}
          />
        </div>
      </div>

      {/* App grid with drag-and-drop */}
      <div className="w-full animate-fade-in-up">
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="app-grid" direction="horizontal">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4 max-w-5xl mx-auto"
              >
                {filtered.map((app, index) => {
                  const Icon = getIconComponent(app.icon)
                  return (
                    <Draggable key={app.id} draggableId={app.id} index={index} isDragDisabled={isDragDisabled}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`group relative flex flex-col items-center gap-3 p-5 rounded-xl border bg-card card-hover cursor-pointer select-none ${
                            snapshot.isDragging ? 'shadow-lg ring-2 ring-primary/20 z-toast scale-[1.02]' : 'shadow-xs'
                          }`}
                          onClick={() => !snapshot.isDragging && navigateToApp(app.code)}
                          role="button"
                          tabIndex={0}
                          aria-label={appName(app)}
                          onKeyDown={(e) => e.key === 'Enter' && navigateToApp(app.code)}
                        >
                          {/* Drag handle */}
                          <div
                            {...provided.dragHandleProps}
                            className="absolute top-2 end-2 p-0.5 rounded opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity duration-fast"
                            onClick={(e) => e.stopPropagation()}
                            aria-label="Reorder"
                          >
                            <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>

                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-xl shadow-sm transition-transform duration-normal ease-spring group-hover:scale-110"
                            style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
                          >
                            <Icon className="h-6 w-6 text-white" />
                          </div>
                          <span className="text-xs font-medium text-center text-foreground leading-tight line-clamp-2">
                            {appName(app)}
                          </span>
                        </div>
                      )}
                    </Draggable>
                  )
                })}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground animate-fade-in">
            <Search className="h-10 w-10 opacity-30" />
            <p className="text-base font-medium">
              {search ? t('base.app.no_match') : t('base.app.no_installed')}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
