import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigationStore } from '@/stores/navigation'
import { ViewPage } from './ViewPage'
import { FormView } from './form/FormView'
import { SearchFilterBar } from './shared/SearchFilterBar'
import type { FilterGroup } from '@/types/view.types'
import type { SearchParams } from '@/lib/searchApi'
import { getQuickFilterDomain } from '@/lib/searchApi'
import { Skeleton } from '@/components/ui/skeleton'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AlertCircle, AlertTriangle, List, Columns3, LayoutGrid, Calendar, ClipboardList, GitBranch, GanttChart, Activity, Table2, Image, BarChart3, MapPin, Search, Pencil, Sparkles, Grid3x3, Network, Palette } from 'lucide-react'
import { useTranslation } from '@/lib/i18n'
import { getPage } from '@/lib/pageRegistry'
import { useModelViews } from '@/hooks/useModelQuery'
import { ComponentRegistry } from '@/core/ComponentRegistry'
import { Slot } from '@/core/useComponent'
import { useStudioStore } from '@/stores/studio'

interface ViewRendererProps {
  model: string
  viewType: string
  viewId?: string
  token: string
}

interface ViewDefinition {
  id: string
  name: string
  type: string
  model: string
  fields: any
  filters?: any[]
  search?: boolean
  create?: boolean
  edit?: boolean
  delete?: boolean
  orderBy?: string[]
  limit?: number
}

const VIEW_TYPE_ICONS: Record<string, React.ReactNode> = {
  list: <List className="h-4 w-4" />,
  kanban: <Columns3 className="h-4 w-4" />,
  calendar: <Calendar className="h-4 w-4" />,
  // `dashboard` and `insights` share the same component but are two
  // distinct surfaces — dashboard is manual composition (grid icon),
  // insights is AI-powered (sparkles).
  dashboard: <LayoutGrid className="h-4 w-4" />,
  insights: <Sparkles className="h-4 w-4" />,
  report: <ClipboardList className="h-4 w-4" />,
  tree: <GitBranch className="h-4 w-4" />,
  gantt: <GanttChart className="h-4 w-4" />,
  activity: <Activity className="h-4 w-4" />,
  pivot: <Table2 className="h-4 w-4" />,
  gallery: <Image className="h-4 w-4" />,
  graph: <BarChart3 className="h-4 w-4" />,
  map: <MapPin className="h-4 w-4" />,
  search: <Search className="h-4 w-4" />,
  spreadsheet: <Grid3x3 className="h-4 w-4" />,
  mindmap: <Network className="h-4 w-4" />,
  whiteboard: <Palette className="h-4 w-4" />,
}

export const ViewRenderer: React.FC<ViewRendererProps> = ({ model, viewType, viewId: _viewId, token }) => {
  const { t } = useTranslation()
  const studioSetContext = useStudioStore(s => s.setContext)

  const VIEW_TYPE_LABELS: Record<string, string> = {
    list: t('base.view.list'),
    kanban: t('base.view.kanban'),
    calendar: t('base.view.calendar'),
    // Two distinct surfaces: Dashboard (manual composition) and
    // Insights (AI-powered auto-build with insights panel).
    dashboard: t('base.view.dashboard') || 'Dashboard',
    insights: t('base.view.insights') || 'Insights',
    report: t('base.view.report') || 'Report',
    tree: t('base.view.tree') || 'Tree',
    gantt: t('base.view.gantt') || 'Gantt',
    activity: t('base.view.activity') || 'Activity',
    pivot: t('base.view.pivot') || 'Pivot',
    gallery: t('base.view.gallery') || 'Gallery',
    graph: t('base.view.graph') || 'Graph',
    map: t('base.view.map') || 'Map',
    search: t('base.view.search') || 'Search',
    spreadsheet: t('base.view.spreadsheet') || 'Spreadsheet',
    mindmap: t('base.view.mindmap') || 'Mindmap',
    whiteboard: t('base.view.whiteboard') || 'Whiteboard',
  }

  // Fetch all views for this model via react-query (cached, deduplicated)
  const { data: allViews = [], isLoading: loading, error: queryError } = useModelViews({
    model,
    token,
    enabled: !!model,
  })

  const error = queryError ? (queryError instanceof Error ? queryError.message : t('base.view.failed_load')) : null

  // View type switching
  const [activeViewType, setActiveViewType] = useState(viewType)

  // Derive available view types from cached views
  const availableViewTypes = useMemo(() => {
    const types = new Set<string>()
    for (const v of allViews) {
      const vt = v.type || (v as any)._type
      if (vt && vt !== 'form' && vt !== 'modal') types.add(vt)
    }
    return Array.from(types)
  }, [allViews])

  // Find the active view definition
  const viewDef = useMemo(() => {
    const targetType = activeViewType || viewType
    const match = allViews.find((v: any) => (v.type || v._type) === targetType)
    if (match) return match as ViewDefinition
    // Fallback to first non-form view
    const fallback = allViews.find((v: any) => {
      const t = v.type || v._type
      return t !== 'form' && t !== 'modal'
    })
    return (fallback as ViewDefinition) || null
  }, [allViews, activeViewType, viewType])

  // Find form view from cached views
  const formViewDef = useMemo(() => {
    return (allViews.find((v: any) => (v.type || v._type) === 'form') as ViewDefinition) || null
  }, [allViews])

  // Sync studio context when model/view changes
  useEffect(() => {
    if (model && viewDef) {
      studioSetContext(model, viewDef.id || null, viewDef.type || activeViewType || null)
    }
  }, [model, viewDef, activeViewType, studioSetContext])

  const navViewType = useNavigationStore((s) => s.viewType)
  const navRecordId = useNavigationStore((s) => s.recordId)
  const navigateToForm = useNavigationStore((s) => s.navigateToForm)
  const navigateToList = useNavigationStore((s) => s.navigateToList)
  const smartDomain = useNavigationStore((s) => s.smartDomain)
  const clearSmartDomain = useNavigationStore((s) => s.clearSmartDomain)

  // --- Search / Filter state (shared across list & kanban) ---
  const [searchInput, setSearchInput] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedFilter, setSelectedFilter] = useState('all')
  const [autoFilterValues, setAutoFilterValues] = useState<Record<string, string>>({})
  const [advancedFilter, setAdvancedFilter] = useState<FilterGroup>({ operator: 'AND', conditions: [], groups: [] })

  // Debounce search input → searchTerm (300ms)
  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(searchInput), 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Reset when model changes
  useEffect(() => {
    setActiveViewType(viewType)
    // Reset search state
    setSearchInput('')
    setSearchTerm('')
    setSelectedFilter('all')
    setAutoFilterValues({})
    setAdvancedFilter({ operator: 'AND', conditions: [], groups: [] })
  }, [model, viewType])

  // Clear smart domain when user changes filters or search (they're taking over filtering)
  useEffect(() => {
    if (smartDomain && (searchInput || selectedFilter !== 'all' || Object.keys(autoFilterValues).length > 0)) {
      clearSmartDomain()
    }
  }, [searchInput, selectedFilter, autoFilterValues])

  // Switch view type — no extra fetch needed, views are cached by react-query
  const switchViewType = useCallback((newType: string) => {
    if (newType === activeViewType) return
    setActiveViewType(newType)
  }, [activeViewType])

  const handleNavigate = useCallback((target: 'list' | 'form', recordId?: string) => {
    if (target === 'form') navigateToForm(recordId)
    else navigateToList()
  }, [navigateToForm, navigateToList])

  const handleBack = useCallback(() => {
    navigateToList()
  }, [navigateToList])

  // Immediate search on Enter (skip debounce) — must be before early returns
  const handleSearchSubmit = useCallback(() => {
    setSearchTerm(searchInput)
  }, [searchInput])

  // View type switcher
  const renderViewTypeSwitcher = () => {
    if (availableViewTypes.length <= 1) return null
    return (
      <div className="flex items-center border rounded-lg p-0.5 gap-0.5">
        {availableViewTypes.map(type => (
          <Button
            key={type}
            variant={activeViewType === type ? 'default' : 'ghost'}
            size="sm"
            className="h-7 px-2.5 gap-1.5"
            onClick={() => switchViewType(type)}
            title={VIEW_TYPE_LABELS[type] || type}
          >
            {VIEW_TYPE_ICONS[type] || null}
            <span className="text-xs hidden sm:inline">{VIEW_TYPE_LABELS[type] || type}</span>
          </Button>
        ))}
      </div>
    )
  }

  // Component resolution context — must be before early returns (Rules of Hooks)
  const resolveCtx = useMemo(() => ({ model, viewType: viewDef?.type }), [model, viewDef?.type])

  // --- Render states ---

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-10 w-full" />
        <div className="space-y-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="flex items-center gap-3 p-4">
          <AlertCircle className="h-5 w-5 text-destructive shrink-0" />
          <div>
            <p className="font-medium text-destructive">{t('base.view.error')}</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!viewDef) {
    return (
      <Card className="border-yellow-500/50">
        <CardContent className="flex items-center gap-3 p-4">
          <AlertTriangle className="h-5 w-5 text-yellow-500 shrink-0" />
          <div>
            <p className="font-medium">{t('base.view.warning')}</p>
            <p className="text-sm text-muted-foreground">
              {t('base.view.no_definition', { model, type: viewType })}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // --- Build server-side search params from active filters ---
  const quickDomain = getQuickFilterDomain(viewDef, selectedFilter)
  // Merge smart domain into the quick domain if present
  let domainForServer = quickDomain
  if (smartDomain && smartDomain.length > 0) {
    domainForServer = domainForServer ? [...domainForServer, ...smartDomain] : smartDomain
  }

  const searchParams: SearchParams = {
    search: searchTerm || undefined,
    filters: advancedFilter,
    domain: domainForServer,
    autoFilters: Object.keys(autoFilterValues).length > 0 ? autoFilterValues : undefined,
  }

  // Render search bar for list/kanban views
  const renderSearchBar = () => {
    if (!viewDef) return null
    const vt = viewDef.type
    if (vt !== 'list' && vt !== 'kanban' && vt !== 'calendar' && vt !== 'tree' && vt !== 'activity' && vt !== 'gantt' && vt !== 'gallery' && vt !== 'map') return null

    return (
      <SearchFilterBar
        definition={viewDef}
        searchTerm={searchInput}
        onSearchChange={setSearchInput}
        onSearch={handleSearchSubmit}
        selectedFilter={selectedFilter}
        onFilterChange={setSelectedFilter}
        autoFilterValues={autoFilterValues}
        onAutoFilterChange={setAutoFilterValues}
        advancedFilter={advancedFilter}
        onAdvancedFilterChange={setAdvancedFilter}
        model={model}
        token={token}
      />
    )
  }

  // Form navigation from list, kanban, or calendar
  const navigableTypes = ['list', 'kanban', 'calendar', 'tree', 'activity', 'gantt', 'gallery', 'map']
  if (navViewType === 'form' && navigableTypes.includes(viewDef.type)) {
    const formDef = formViewDef || viewDef

    // Custom page component override (e.g. report_template_editor)
    const componentName = (formDef as any).component
    if (componentName) {
      const PageComponent = getPage(componentName)
      if (PageComponent) {
        return <PageComponent token={token} definition={formDef} recordId={navRecordId} onBack={handleBack} />
      }
    }

    // Resolve FormView from registry (allows module overrides)
    const ResolvedForm = ComponentRegistry.resolve('view.form', resolveCtx) || FormView

    return (
      <ResolvedForm
        definition={formDef}
        token={token}
        recordId={navRecordId}
        mode={navRecordId ? 'view' : 'create'}
        onBack={handleBack}
      />
    )
  }

  const switcher = renderViewTypeSwitcher()
  const searchBar = renderSearchBar()
  const studioEnabled = useStudioStore.getState().enabled
  const editInStudio = (
    <Button
      variant={studioEnabled ? "default" : "ghost"}
      size="sm"
      className={`h-8 text-xs gap-1 ${studioEnabled ? 'bg-violet-600 hover:bg-violet-500 text-white' : ''}`}
      onClick={() => {
        const studio = useStudioStore.getState()
        studio.setContext(model, viewDef.id || null, viewDef.type || null)
        if (!studio.enabled) studio.setEnabled(true)
        else studio.setEnabled(false)
      }}
    >
      <Pencil className="h-3.5 w-3.5" />
      {studioEnabled ? 'Exit Studio' : 'Studio'}
    </Button>
  )

  const topBarActions = (
    <div className="flex items-center gap-2">
      {switcher}
      {editInStudio}
      {/* Slot: modules can inject extra toolbar actions */}
      <Slot name="slot.view.toolbar" context={resolveCtx} slotProps={{ model, token, viewDef }} className="flex items-center gap-2" />
    </div>
  )

  // --- Resolve view component from ComponentRegistry (defaults + overrides) ---

  // Views that support navigation (clicking a row opens form)
  const NAVIGABLE_TYPES = new Set(['list', 'kanban', 'calendar', 'tree', 'activity', 'gantt', 'gallery', 'map'])
  // Views that fill height
  const FILL_HEIGHT_TYPES = new Set(['kanban', 'calendar', 'gantt', 'map'])
  // Views that have a search bar
  const SEARCHABLE_TYPES = new Set(['list', 'kanban', 'calendar', 'tree', 'activity', 'gantt', 'gallery', 'map'])

  // Resolve from ComponentRegistry — includes built-in defaults registered at bootstrap
  const registryKey = `view.${viewDef.type}`
  const ResolvedView = ComponentRegistry.resolve(registryKey, resolveCtx)

  if (!ResolvedView) {
    return (
      <ViewPage title={t(viewDef.name)}>
        <Card>
          <CardContent className="p-8">
            <p className="text-muted-foreground">
              {t('base.view.not_implemented', { type: viewDef.type })}
            </p>
          </CardContent>
        </Card>
      </ViewPage>
    )
  }

  // Special case: direct form view (menu points to form type)
  if (viewDef.type === 'form') {
    const formComponentName = (viewDef as any).component
    if (formComponentName) {
      const PageComp = getPage(formComponentName)
      if (PageComp) {
        return <PageComp token={token} definition={viewDef} recordId={navRecordId} onBack={handleBack} />
      }
    }
    return <ResolvedView definition={viewDef} token={token} onBack={handleBack} />
  }

  // Build shared props
  const viewProps: Record<string, any> = { definition: viewDef, token }
  if (NAVIGABLE_TYPES.has(viewDef.type)) {
    viewProps.onNavigate = handleNavigate
    viewProps.searchParams = searchParams
  }

  return (
    <ViewPage
      title={t(viewDef.name)}
      fillHeight={FILL_HEIGHT_TYPES.has(viewDef.type)}
      topBarActions={topBarActions}
      subBar={SEARCHABLE_TYPES.has(viewDef.type) ? searchBar : undefined}
    >
      <ResolvedView {...viewProps} />
    </ViewPage>
  )
}
