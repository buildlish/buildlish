/**
 * HomeShell — renders the home screen from a layout config.
 *
 * Pure dispatcher: looks up each slot in HomeRegistry and renders the
 * registered component. No layout-specific JSX lives here, so swapping
 * the layout (per-user, per-surface, per-persona) just changes what
 * widgets fire — the shell itself stays untouched.
 *
 * Search/drill state lives in the shell (not in the widgets) because
 * both Hero (the search input) and BentoCategories (drill on click)
 * need to share it. The shell threads them in as widget config.
 */
import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, GripVertical, Search } from 'lucide-react'
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd'
import * as LucideIcons from 'lucide-react'
import { useCurrentUser } from '@/core/AppContext'
import { useNavigationStore, type AppItem } from '@/stores/navigation'
import { HomeRegistry } from '@/core/HomeRegistry'
import { useAppCategories, systemCategoryCodes } from '@/hooks/useAppCategories'
import { cn } from '@/lib/utils'

function getIcon(name?: string): React.ElementType {
  if (!name) return LucideIcons.Box
  const pascal = name.split('-').map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join('')
  return (LucideIcons as any)[pascal] || LucideIcons.Box
}

interface HomeShellProps { token: string }

export const HomeShell: React.FC<HomeShellProps> = ({ token }) => {
  const user = useCurrentUser()
  const apps = useNavigationStore((s) => s.apps)
  const setApps = useNavigationStore((s) => s.setApps)
  const navigateToApp = useNavigationStore((s) => s.navigateToApp)
  const { categories } = useAppCategories()
  const systemSet = useMemo(() => systemCategoryCodes(categories), [categories])

  // Search + drill state live in the shell so the Hero (input) and
  // BentoCategories (tile clicks) can share them — both widgets are
  // generic; the shell wires them together via config props.
  const [query, setQuery] = useState('')
  const [drillKey, setDrillKey] = useState<string | null>(null)

  // Layout: per-user override (localStorage) → registry default.
  const [layout, setLayout] = useState(() => HomeRegistry.loadLayout(user?.id))
  // Reload when user changes (logout/login swaps the key).
  useEffect(() => { setLayout(HomeRegistry.loadLayout(user?.id)) }, [user?.id])

  // Auto-fetch apps when store is empty (covers deep-URL landings).
  useEffect(() => {
    if (apps.length > 0) return
    const domain = JSON.stringify([
      ['status', '=', 'installed'],
      ['isActive', '=', true],
      ['application', '=', true],
      ['hidden', '=', false],
    ])
    fetch(`/api/v1/modules?limit=100&domain=${encodeURIComponent(domain)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        if (!r?.data) return
        const appData: AppItem[] = (r.data || []).map((a: any) => ({
          id: a.id, name: a.name, code: a.code, description: a.description,
          icon: a.icon, color: a.color, category: a.category, module: a.code,
          sequence: a.sequence || 10, status: 'active',
        }))
        appData.sort((a, b) => a.sequence - b.sequence)
        setApps(appData)
      })
      .catch(() => {})
  }, [apps.length, token, setApps])

  const searchResults = useMemo(() => {
    if (!query.trim()) return null
    const q = query.toLowerCase()
    return apps.filter((a) =>
      a.status === 'active' && (
        a.name.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.category?.toLowerCase().includes(q)
      ),
    )
  }, [apps, query])

  const drilled = useMemo(() => {
    if (!drillKey) return null
    // The Bento widget folds every category whose `kind === 'system'`
    // into one synthetic group keyed 'System'. The drill filter expands
    // that fold back into the real category codes so the System tile
    // resolves to actual modules. For workspace categories it's just
    // an equality check.
    const matches = (cat: string | undefined): boolean => {
      if (!cat) return false
      if (drillKey === 'System') return systemSet.has(cat)
      return cat === drillKey
    }
    // Every module returned by the apps API is already gated by
    // `application: true` + `status: 'installed'`, so a dotted code
    // (e.g. `hrms.employees`, `finance.@accounting`) means "namespaced
    // submodule that IS a first-class launchable app", not "internal
    // implementation detail to hide". Filtering by `!a.code.includes('.')`
    // erased every HRMS / Operations / Finance sub-app from the drill
    // view — the whole point of the umbrella modules.
    return apps.filter(
      (a) => a.status === 'active' && matches(a.category),
    )
  }, [apps, drillKey, systemSet])

  const inDrillView = !!drillKey && !query.trim()
  const inSearchView = !!query.trim()
  const inHomeView = !inDrillView && !inSearchView

  // Drill-view drag reorder (per-category sequence persistence).
  const onDragEnd = (result: DropResult) => {
    if (!drilled || !result.destination || result.source.index === result.destination.index) return
    const reordered = Array.from(drilled)
    const [moved] = reordered.splice(result.source.index, 1)
    if (!moved) return
    reordered.splice(result.destination.index, 0, moved)
    const updated = reordered.map((app, idx) => ({ ...app, sequence: (idx + 1) * 10 }))
    const others = apps.filter((a) => !drilled.some((g) => g.id === a.id))
    setApps([...updated, ...others])
    for (const app of updated) {
      fetch(`/api/v1/modules/${app.id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sequence: app.sequence }),
      }).catch(() => {})
    }
  }

  // Inject shell-owned state into widgets that need it. Widgets that
  // don't read these keys just ignore them.
  const widgetConfig = (slotConfig: Record<string, any> | undefined) => ({
    ...slotConfig,
    query, onQueryChange: setQuery,
    onSelect: (categoryKey: string) => setDrillKey(categoryKey),
    onAppSelect: (code: string) => navigateToApp(code),
  })

  return (
    <div className="min-h-full bg-background">
      <div className="relative w-full">
        {/* Ambient gradient backdrop — sets the home apart from app pages */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[400px] bg-gradient-to-b from-primary/[0.04] via-background to-background" />
        <div className="pointer-events-none absolute top-0 start-1/4 w-[600px] h-[600px] rounded-full bg-primary/[0.06] blur-3xl" />

        <div className="relative w-full max-w-6xl mx-auto px-6 md:px-10 pt-16 pb-10">
          {inHomeView && (
            <>
              {/* Hero region — only the first non-grid widgets render here.
                  A widget is "hero" if its defaultSpan is 'full' or its
                  declared meta lives at the top of the layout config. */}
              {layout
                .filter((slot) => slot.widget !== 'home.bento_categories')
                .map((slot, i) => {
                  const meta = HomeRegistry.get(slot.widget)
                  if (!meta) return null
                  const Comp = meta.component
                  return (
                    <div key={`${slot.widget}-${i}`} className={i === 0 ? '' : 'mt-3'}>
                      <Comp token={token} span={slot.span ?? meta.defaultSpan} config={widgetConfig(slot.config)} />
                    </div>
                  )
                })}
            </>
          )}

          {/* Drill-view header — only when a category is selected */}
          {inDrillView && (
            <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="pt-6">
              <button
                onClick={() => setDrillKey(null)}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-3"
              >
                <ArrowLeft className="h-4 w-4" /> Back to workspace
              </button>
              <h2 className="text-xl font-semibold tracking-tight">
                {drillKey === 'System' ? 'System & Tools' : drillKey}
              </h2>
              <p className="text-xs text-muted-foreground">
                {drilled?.length ?? 0} {drilled?.length === 1 ? 'app' : 'apps'}
              </p>
            </motion.div>
          )}
        </div>
      </div>

      <div className="relative w-full max-w-6xl mx-auto px-6 md:px-10 pb-16">
        {/* Bento grid (home view only). Pulled out of the simple
            top-down loop because it's THE main visual unit. */}
        {inHomeView && layout.find((s) => s.widget === 'home.bento_categories') && (
          (() => {
            const slot = layout.find((s) => s.widget === 'home.bento_categories')!
            const meta = HomeRegistry.get(slot.widget)
            if (!meta) return null
            const Comp = meta.component
            return <Comp token={token} span={slot.span ?? meta.defaultSpan} config={widgetConfig(slot.config)} />
          })()
        )}

        {/* Drilled apps grid */}
        {inDrillView && drilled && (
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="drill" direction="horizontal">
              {(provided) => (
                <motion.div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  initial="hidden" animate="show"
                  variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4"
                >
                  {drilled.map((app, index) => (
                    <DrilledAppTile
                      key={app.id}
                      app={app}
                      index={index}
                      onClick={() => navigateToApp(app.code)}
                    />
                  ))}
                  {provided.placeholder}
                </motion.div>
              )}
            </Droppable>
          </DragDropContext>
        )}

        {/* Search results */}
        {inSearchView && searchResults && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2">
            <p className="text-xs text-muted-foreground mb-4">
              {searchResults.length} {searchResults.length === 1 ? 'result' : 'results'} for "{query}"
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 md:gap-4">
              {searchResults.map((app, i) => (
                <DrilledAppTile key={app.id} app={app} index={i} onClick={() => navigateToApp(app.code)} draggable={false} />
              ))}
            </div>
            {searchResults.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-20 text-muted-foreground">
                <Search className="h-10 w-10 opacity-30" />
                <p className="text-base font-medium">No apps match "{query}"</p>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}

// Local tile used in drill + search views. Bento tiles live inside
// BentoCategoriesWidget — kept separate so the shell stays small.
function DrilledAppTile({
  app, index, onClick, draggable = true,
}: {
  app: AppItem
  index: number
  onClick: () => void
  draggable?: boolean
}) {
  const Icon = getIcon(app.icon)
  const content = (
    <motion.div
      variants={{ hidden: { opacity: 0, scale: 0.95 }, show: { opacity: 1, scale: 1 } }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      className={cn(
        'group relative flex flex-col items-center gap-3 p-5 rounded-2xl border border-border/60 bg-card cursor-pointer select-none',
        'shadow-xs hover:shadow-md transition-shadow duration-300',
      )}
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label={app.name}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <motion.div
        whileHover={{ scale: 1.08, rotate: -3 }}
        transition={{ type: 'spring', stiffness: 350, damping: 18 }}
        className="flex h-12 w-12 items-center justify-center rounded-xl shadow-sm"
        style={{ backgroundColor: app.color || 'hsl(var(--primary))' }}
      >
        <Icon className="h-6 w-6 text-white" />
      </motion.div>
      <span className="text-xs font-medium text-center leading-tight line-clamp-2">{app.name}</span>
      {app.category && (
        <span className="text-[9px] uppercase tracking-wider text-muted-foreground/60">{app.category}</span>
      )}
    </motion.div>
  )
  if (!draggable) return content
  return (
    <Draggable draggableId={app.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          className={cn(snapshot.isDragging && 'shadow-lg ring-2 ring-primary/20 z-toast')}
        >
          <div className="relative">
            <div
              {...provided.dragHandleProps}
              className="absolute top-2 end-2 z-10 p-0.5 rounded opacity-0 group-hover:opacity-50 hover:!opacity-100 transition-opacity"
              onClick={(e) => e.stopPropagation()}
              aria-label="Reorder"
            >
              <GripVertical className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            {content}
          </div>
        </div>
      )}
    </Draggable>
  )
}
