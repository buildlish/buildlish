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
    const fetchApps = async () => {
      try {
        const response = await fetch('/api/data/apps?limit=100', {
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
  }, [token, apps.length])

  const activeApps = apps.filter((a) => a.status === 'active')
  const filtered = search
    ? activeApps.filter(
        (a) =>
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
        fetch(`/api/data/apps/${app.id}`, {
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
      <div className="flex flex-col items-center min-h-full bg-background px-6 py-12">
        <Skeleton className="h-10 w-full max-w-md mb-10" />
        <div className="w-full max-w-3xl mx-auto grid grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
      </div>
    )
  }

  const isDragDisabled = !!search

  return (
    <div className="flex flex-col items-center min-h-full bg-background px-6 py-12">
      {/* Search */}
      <div className="w-full max-w-md mb-10">
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('base.app.search_apps')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9"
          />
        </div>
      </div>

      {/* App grid with drag-and-drop */}
      <div className="w-full">
        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="app-grid" direction="horizontal">
            {(provided) => (
              <div
                ref={provided.innerRef}
                {...provided.droppableProps}
                className="grid grid-cols-6 gap-4 max-w-3xl mx-auto"
              >
                {filtered.map((app, index) => {
                  const Icon = getIconComponent(app.icon)
                  return (
                    <Draggable key={app.id} draggableId={app.id} index={index} isDragDisabled={isDragDisabled}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`group relative flex flex-col items-center gap-2 p-4 rounded-xl border bg-card hover:bg-accent hover:shadow-md transition-all duration-300 ease-smooth cursor-pointer ${
                            snapshot.isDragging ? 'shadow-lg ring-2 ring-primary/30 z-50' : ''
                          }`}
                          onClick={() => !snapshot.isDragging && navigateToApp(app.code)}
                        >
                          {/* Drag handle */}
                          <div
                            {...provided.dragHandleProps}
                            className="absolute top-1 end-1 p-0.5 rounded opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
                          </div>

                          <div
                            className="flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 ease-smooth group-hover:scale-105"
                            style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
                          >
                            <Icon className="h-6 w-6 text-white" />
                          </div>
                          <span className="text-xs font-medium text-center text-foreground leading-tight">
                            {app.name}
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
          <div className="text-center py-16 text-muted-foreground">
            {search ? t('base.app.no_match') : t('base.app.no_installed')}
          </div>
        )}
      </div>
    </div>
  )
}
