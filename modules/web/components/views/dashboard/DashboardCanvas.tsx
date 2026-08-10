import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Responsive, WidthProvider, type Layout } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
// `react-resizable/css/styles.css` would be the second default sheet
// but pnpm doesn't hoist react-resizable to the top — and we override
// the handle anyway in `src/styles/globals.css` (`.rgl-buildlish
// .react-resizable-handle::after`), so the upstream sheet is dead
// weight. If you ever switch to npm/yarn and want the upstream visual
// instead, re-add the import there.
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DashboardFilters } from './DashboardFilters'
import { WidgetContainer } from './widgets/WidgetContainer'
import { useDashboardFilters } from './hooks/useDashboardFilters'
import { loadLayout, saveLayout, clearLayout } from './dashboardStorage'
import { EmptyState } from '../shared/EmptyState'
import { cn } from '@/lib/utils'
import {
  Edit3, Save, X, Plus, MoreHorizontal, Copy, Trash2, RefreshCw, RotateCcw,
  Activity, BarChart3, Gauge as GaugeIcon, LineChart, ListChecks, Type as TypeIcon,
  Minus, ExternalLink, Sparkles, LayoutDashboard,
} from 'lucide-react'
import type {
  DashboardWidgetDefinition, DashboardFilterDefinition, DashboardLayoutItem, WidgetType,
} from '@/types/view.types'

const ResponsiveGridLayout = WidthProvider(Responsive)

/**
 * Per-widget-type defaults used by both the Add-Widget gallery and the
 * fallback sizing when a widget is created without explicit dimensions.
 * Exported so wrappers (Insights view) can introspect the same set.
 */
export const WIDGET_TYPE_META: Record<WidgetType, {
  label: string
  icon: React.ComponentType<any>
  description: string
  defaultSize: { w: number; h: number; minW?: number; minH?: number }
  needsModel: boolean
}> = {
  metric:    { label: 'Metric',    icon: Activity,        description: 'Single number with optional icon',                defaultSize: { w: 3, h: 3, minW: 2, minH: 2 }, needsModel: true  },
  kpi:       { label: 'KPI',       icon: Sparkles,        description: 'Metric + trend vs previous period',               defaultSize: { w: 3, h: 4, minW: 2, minH: 3 }, needsModel: true  },
  gauge:     { label: 'Gauge',     icon: GaugeIcon,       description: 'Radial progress against a target',                defaultSize: { w: 3, h: 4, minW: 2, minH: 3 }, needsModel: true  },
  sparkline: { label: 'Sparkline', icon: LineChart,       description: 'Tiny inline trend line',                          defaultSize: { w: 3, h: 3, minW: 2, minH: 2 }, needsModel: true  },
  chart:     { label: 'Chart',     icon: BarChart3,       description: 'Bar, line, pie, area or donut chart',             defaultSize: { w: 6, h: 5, minW: 3, minH: 3 }, needsModel: true  },
  list:      { label: 'List',      icon: ListChecks,      description: 'Top-N records from any model',                    defaultSize: { w: 6, h: 6, minW: 3, minH: 3 }, needsModel: true  },
  text:      { label: 'Text',      icon: TypeIcon,        description: 'Markdown note: headings, lists, links',           defaultSize: { w: 4, h: 3, minW: 2, minH: 2 }, needsModel: false },
  divider:   { label: 'Divider',   icon: Minus,           description: 'Section heading separator',                       defaultSize: { w: 12, h: 1, minW: 4, minH: 1 }, needsModel: false },
  iframe:    { label: 'Embed',     icon: ExternalLink,    description: 'Embed an external URL (Metabase, Looker, etc.)',  defaultSize: { w: 6, h: 6, minW: 3, minH: 3 }, needsModel: false },
  custom:    { label: 'Custom',    icon: LayoutDashboard, description: 'Custom React widget from registry',               defaultSize: { w: 4, h: 4, minW: 2, minH: 2 }, needsModel: false },
}

export interface DashboardCanvasProps {
  /** Stable id for layout persistence. When null/empty, layout is not
   *  saved across reloads — fine for AI-rendered drafts. */
  canvasId?: string | null
  token: string
  widgets: DashboardWidgetDefinition[]
  /** Setter for the widgets. Omit to lock the canvas read-only — the
   *  Edit / Add Widget / Reset controls won't appear. Used by Insights
   *  view to keep the AI-mode draft non-editable. */
  setWidgets?: React.Dispatch<React.SetStateAction<DashboardWidgetDefinition[]>>
  filterDefs?: DashboardFilterDefinition[]
  cols?: number
  rowHeight?: number
  refreshInterval?: number
  /** Force read-only regardless of `setWidgets` — used by `readonly: true`
   *  definitions where authors want a pure presentational view. */
  readonly?: boolean
  /** Default model code used when authoring a new data widget. */
  defaultModel?: string
  /** Slot rendered at the start of the toolbar. Use for the Insights
   *  Manual/AI mode switcher. */
  toolbarStart?: React.ReactNode
  /** Slot rendered between Refresh and Edit. Use for "Customize". */
  toolbarExtra?: React.ReactNode
  /** Slot rendered above the widget grid (after filters). Use for the
   *  AI Insights panel. */
  aboveGrid?: React.ReactNode
  /** Override the initial layout. When set, the canvas uses this
   *  instead of localStorage / per-widget defaults. AI mode uses it. */
  initialLayoutOverride?: DashboardLayoutItem[] | null
  /** Empty-state copy when the canvas has no widgets and is not in
   *  edit mode. Defaults pitched to a generic Dashboard. */
  emptyTitle?: string
  emptyDescription?: string
  /** Externally controlled refresh tick. When provided, the canvas
   *  uses it INSTEAD of its own counter — Insights view passes this so
   *  the insights panel and the widgets refetch together. */
  externalRefreshKey?: number
  /** Notifies the parent of a refresh request — Insights view uses it
   *  to bump its own AI panel refresh tick. */
  onRefresh?: () => void
}

/**
 * DashboardCanvas — the shared interactive surface (grid + edit mode +
 * filters + add/remove widget). Both `DashboardView` (manual) and
 * `InsightsView` (AI) compose this — the only difference is which
 * widgets they hand in and which toolbar slots they fill.
 */
export const DashboardCanvas: React.FC<DashboardCanvasProps> = ({
  canvasId, token, widgets, setWidgets,
  filterDefs = [], cols = 12, rowHeight = 80, refreshInterval,
  readonly = false, defaultModel,
  toolbarStart, toolbarExtra, aboveGrid,
  initialLayoutOverride, emptyTitle, emptyDescription,
  externalRefreshKey, onRefresh,
}) => {
  const editable = !readonly && !!setWidgets
  const { filters, setFilter, domain } = useDashboardFilters(filterDefs)

  const [editing, setEditing] = useState(false)
  const [internalRefreshKey, setInternalRefreshKey] = useState(0)
  const refreshKey = externalRefreshKey ?? internalRefreshKey
  const triggerRefresh = useCallback(() => {
    setInternalRefreshKey(k => k + 1)
    onRefresh?.()
  }, [onRefresh])

  useEffect(() => {
    if (!refreshInterval || refreshInterval <= 0) return
    const timer = setInterval(() => setInternalRefreshKey(k => k + 1), refreshInterval * 1000)
    return () => clearInterval(timer)
  }, [refreshInterval])

  // ── Layout — load order:
  //   1. `initialLayoutOverride` (AI mode passes this in)
  //   2. saved (localStorage by canvasId)
  //   3. derived from each widget's x/y/w/h or its meta defaults
  const initialLayout = useMemo<Layout[]>(() => {
    if (initialLayoutOverride) return initialLayoutOverride.map(l => ({ ...l }))
    const saved = canvasId ? loadLayout(canvasId) : null
    if (saved) return saved.map(l => ({ ...l }))

    let cursorX = 0
    let cursorY = 0
    return widgets.map(w => {
      const meta = WIDGET_TYPE_META[w.type]
      const width = Math.min(cols, w.w ?? w.colspan ?? meta.defaultSize.w)
      const height = w.h ?? w.rowspan ?? meta.defaultSize.h
      if (cursorX + width > cols) { cursorX = 0; cursorY += 1 }
      const item: Layout = {
        i: w.id,
        x: w.x ?? cursorX,
        y: w.y ?? cursorY,
        w: width,
        h: height,
        minW: w.minW ?? meta.defaultSize.minW,
        minH: w.minH ?? meta.defaultSize.minH,
      }
      cursorX += width
      return item
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canvasId, cols, initialLayoutOverride])

  const [layout, setLayout] = useState<Layout[]>(initialLayout)

  // Adopt fresh initial layouts when AI mode swaps `initialLayoutOverride`.
  useEffect(() => {
    if (initialLayoutOverride) setLayout(initialLayoutOverride.map(l => ({ ...l })))
  }, [initialLayoutOverride])

  // Keep the layout in sync with widget add/remove. New widgets land
  // at the bottom; removed widgets get filtered out so the cursor
  // doesn't trap on empty cells.
  useEffect(() => {
    setLayout(prev => {
      const widgetIds = new Set(widgets.map(w => w.id))
      const filtered = prev.filter(l => widgetIds.has(l.i))
      const known = new Set(filtered.map(l => l.i))
      const additions: Layout[] = []
      const maxY = filtered.reduce((m, l) => Math.max(m, l.y + l.h), 0)
      let row = maxY
      let col = 0
      for (const w of widgets) {
        if (known.has(w.id)) continue
        const meta = WIDGET_TYPE_META[w.type]
        const width = w.w ?? meta.defaultSize.w
        const height = w.h ?? meta.defaultSize.h
        if (col + width > cols) { col = 0; row += 1 }
        additions.push({
          i: w.id, x: col, y: row, w: width, h: height,
          minW: meta.defaultSize.minW, minH: meta.defaultSize.minH,
        })
        col += width
      }
      return [...filtered, ...additions]
    })
  }, [widgets, cols])

  // ── Edit actions ──

  const handleLayoutChange = useCallback((next: Layout[]) => {
    if (!editing) return
    setLayout(next)
  }, [editing])

  const saveLayoutToStorage = useCallback(() => {
    if (!canvasId) return
    saveLayout(canvasId, layout.map(l => ({
      i: l.i, x: l.x, y: l.y, w: l.w, h: l.h,
      minW: l.minW, minH: l.minH, maxW: l.maxW, maxH: l.maxH,
    })))
  }, [canvasId, layout])

  const handleExitEdit = useCallback((save: boolean) => {
    if (save) saveLayoutToStorage()
    setEditing(false)
  }, [saveLayoutToStorage])

  const handleResetLayout = useCallback(() => {
    if (canvasId) clearLayout(canvasId)
    setLayout(initialLayout)
  }, [canvasId, initialLayout])

  // Add a new widget of the requested type with sensible defaults.
  const addWidget = useCallback((type: WidgetType) => {
    if (!setWidgets) return
    const meta = WIDGET_TYPE_META[type]
    const id = `w_${Math.random().toString(36).slice(2, 10)}`
    const base = { id, type, title: meta.label } as any
    let w: DashboardWidgetDefinition
    switch (type) {
      case 'metric':
      case 'kpi':
      case 'gauge':
      case 'sparkline':
        w = {
          ...base,
          model: defaultModel || '',
          measure: { fn: 'count', field: 'id' },
          max: type === 'gauge' ? 100 : undefined,
          groupBy: type === 'sparkline' ? 'createdAt' : undefined,
        }
        break
      case 'chart':
        w = { ...base, model: defaultModel || '', chartType: 'bar', groupBy: 'createdAt', measure: { fn: 'count', field: 'id' } }
        break
      case 'list':
        w = { ...base, model: defaultModel || '', fields: ['name'], limit: 5 }
        break
      case 'text':
        w = { ...base, content: '## New text block\n\nDouble-click to edit (coming soon).' }
        break
      case 'divider':
        w = { ...base, label: 'New section' }
        break
      case 'iframe':
        w = { ...base, url: 'https://example.com' }
        break
      case 'custom':
        w = { ...base, component: '', props: {} }
        break
    }
    setWidgets(prev => [...prev, w])
  }, [defaultModel, setWidgets])

  const duplicateWidget = useCallback((id: string) => {
    if (!setWidgets) return
    setWidgets(prev => {
      const src = prev.find(w => w.id === id)
      if (!src) return prev
      const clone = { ...src, id: `w_${Math.random().toString(36).slice(2, 10)}`, title: (src.title || src.type) + ' (copy)' }
      return [...prev, clone]
    })
  }, [setWidgets])

  const removeWidget = useCallback((id: string) => {
    if (!setWidgets) return
    setWidgets(prev => prev.filter(w => w.id !== id))
  }, [setWidgets])

  // ── Toolbar ──

  const toolbar = (
    <div className="flex items-center gap-2 shrink-0">
      {toolbarStart}
      <div className="flex items-center gap-2 ms-auto">
        <Button variant="ghost" size="sm" onClick={triggerRefresh} title="Refresh data">
          <RefreshCw className="h-4 w-4" />
        </Button>

        {toolbarExtra}

        {editable && !editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Edit3 className="h-4 w-4 me-1.5" />
            Edit
          </Button>
        )}

        {editable && editing && (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 me-1.5" />
                  Add widget
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel>Pick a widget</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {(Object.keys(WIDGET_TYPE_META) as WidgetType[]).map(type => {
                  const meta = WIDGET_TYPE_META[type]
                  const Icon = meta.icon
                  return (
                    <DropdownMenuItem key={type} onClick={() => addWidget(type)} className="flex items-start gap-3 py-2">
                      <Icon className="h-4 w-4 mt-0.5 shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium">{meta.label}</span>
                        <span className="text-xs text-muted-foreground">{meta.description}</span>
                      </div>
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button variant="ghost" size="sm" onClick={handleResetLayout} title="Reset to default layout">
              <RotateCcw className="h-4 w-4" />
            </Button>

            <Button variant="ghost" size="sm" onClick={() => handleExitEdit(false)}>
              <X className="h-4 w-4 me-1.5" />
              Cancel
            </Button>

            <Button size="sm" onClick={() => handleExitEdit(true)}>
              <Save className="h-4 w-4 me-1.5" />
              Save layout
            </Button>
          </>
        )}
      </div>
    </div>
  )

  // ── Render ──

  if (widgets.length === 0 && !editing) {
    return (
      <div className="flex flex-col gap-4">
        {toolbar}
        <EmptyState
          type="no_data"
          icon={<LayoutDashboard />}
          title={emptyTitle || 'Empty dashboard'}
          description={emptyDescription
            || (editable ? 'Click the edit button to add widgets.' : 'No widgets configured.')}
          action={editable ? { label: 'Edit', onClick: () => setEditing(true) } : undefined}
        />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {toolbar}

      {filterDefs.length > 0 && (
        <DashboardFilters
          filters={filterDefs}
          values={filters}
          onChange={setFilter}
        />
      )}

      {aboveGrid}

      <ResponsiveGridLayout
        className={cn('rgl-buildlish', editing && 'rgl-editing')}
        layouts={{ lg: layout, md: layout, sm: layout, xs: layout, xxs: layout }}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: cols, md: cols, sm: 6, xs: 4, xxs: 2 }}
        rowHeight={rowHeight}
        margin={[16, 16]}
        containerPadding={[0, 0]}
        isDraggable={editing}
        isResizable={editing}
        draggableHandle=".widget-drag-handle"
        compactType="vertical"
        onLayoutChange={handleLayoutChange}
      >
        {widgets.map(widget => (
          <div key={widget.id} className="min-w-0 relative">
            {editing && (
              <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-2 py-1 bg-background/90 backdrop-blur-sm border-b rounded-t-md">
                <button
                  type="button"
                  aria-label="Drag"
                  className="widget-drag-handle cursor-move text-muted-foreground hover:text-foreground text-xs flex items-center gap-1.5"
                  title="Drag to move"
                >
                  <MoreHorizontal className="h-3.5 w-3.5 rotate-90" />
                  <span className="truncate max-w-[140px]">{widget.title || widget.type}</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => duplicateWidget(widget.id)}
                    className="rounded p-1 hover:bg-muted text-muted-foreground hover:text-foreground"
                    title="Duplicate"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWidget(widget.id)}
                    className="rounded p-1 hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
            <div className={cn('h-full w-full', editing && 'pt-7')}>
              <WidgetContainer
                widget={widget}
                globalDomain={domain}
                token={token}
                refreshKey={refreshKey}
              />
            </div>
          </div>
        ))}
      </ResponsiveGridLayout>
    </div>
  )
}

/** Re-exported here so wrappers can import everything from one barrel. */
export { registerDashboardWidget } from './widgets/customRegistry'
