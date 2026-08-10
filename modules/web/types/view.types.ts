import { ReactNode } from 'react'
import type { Domain } from '@/lib/domain'

export type ViewType =
  | 'list'
  | 'form'
  | 'modal'
  | 'kanban'
  | 'calendar'
  | 'gantt'
  | 'graph'
  | 'pivot'
  | 'map'
  | 'dashboard'
  | 'tree'
  | 'activity'
  | 'gallery'
  | 'search'
  | 'report'

export interface GroupDefinition {
  string?: string          // Group title (optional — no title = invisible group)
  columns?: number         // 1 or 2 column layout (default: 2)
  fields: string[]         // Field names in this group
}

export interface TabDefinition {
  name: string             // Tab label
  groups: GroupDefinition[] // Groups within this tab
}

export interface LayoutDefinition {
  header?: GroupDefinition[]   // Top section (always visible, above tabs)
  tabs?: TabDefinition[]       // Tabbed sections
  dynamicTabs?: DynamicTabDefinition  // Tabs auto-generated from a related model
  footer?: GroupDefinition[]   // Bottom section (always visible, below tabs)
}

export interface ViewDefinition {
  id: string
  name: string
  type: ViewType
  model: string
  priority?: number
  arch?: string
  fields?: Record<string, FieldDefinition>
  layout?: LayoutDefinition
  groups?: any[]
  context?: Record<string, any>
  domain?: Domain
  groupBy?: string[]
  orderBy?: string[]
  limit?: number
  search?: boolean
  create?: boolean
  edit?: boolean
  delete?: boolean
  duplicate?: boolean
  export?: boolean
  import?: boolean
  archive?: boolean
  multi?: boolean
  toolbar?: ToolbarDefinition
  filters?: FilterDefinition[]
  /** Auto-generated filters from model schema (selection/boolean fields) */
  _autoFilters?: FilterDefinition[]
  actions?: ActionDefinition[]
  /**
   * Unified form header config — single place to define toolbar actions and smart buttons.
   * Replaces scattered `serverActions`, `toolbar.actions`, `smartButtons` properties.
   *
   * `header.actions` supports mixed array:
   *   - `string` → DB server action code (fetched via API)
   *   - `ActionDefinition` → inline action object (rendered directly)
   */
  header?: HeaderDefinition
  /** @deprecated Use `header.actions` with string codes instead */
  serverActions?: string[]
}

export interface HeaderDefinition {
  /** Action buttons — string = DB server action code, object = inline action */
  actions?: (string | ActionDefinition)[]
  /** Smart buttons — related record stat counters */
  smartButtons?: SmartButtonDefinition[]
}

export interface FieldDefinition {
  type: string
  string?: string
  required?: boolean
  readonly?: boolean
  invisible?: boolean
  hidden?: boolean
  help?: string
  placeholder?: string
  widget?: string
  options?: Record<string, any>
  domain?: Domain
  context?: Record<string, any>
  relation?: string
  selection?: Array<[string, string]>
  digits?: [number, number]
  size?: number
  colspan?: number
  rows?: number
  enum?: string[]
  length?: number
  min?: number
  max?: number
  step?: number
  scale?: number
  currency?: string
  currencyField?: string
  accept?: string
  reference?: { table: string; field?: string }
}

export interface ToolbarDefinition {
  actions?: ActionDefinition[]
  print?: PrintDefinition[]
  exports?: ExportDefinition[]
}

export interface FilterDefinition {
  id: string
  name: string
  domain: Domain
  context?: Record<string, any>
  groupBy?: string[]
  default?: boolean
  separator?: boolean
  /** Filter type: predefined (button), selection (dropdown), boolean (toggle) */
  type?: 'predefined' | 'selection' | 'boolean'
  /** The model field this filter applies to */
  field?: string
  /** Options for selection-type filters */
  options?: { value: string; label: string }[]
}

export interface ActionDefinition {
  id: string
  name: string
  type: 'object' | 'action' | 'url'
  icon?: string
  method?: string
  action?: string
  url?: string
  target?: '_self' | '_blank'
  context?: Record<string, any>
  domain?: Domain
  confirm?: string
  multi?: boolean
  groups?: string[]
}

export interface PrintDefinition {
  id: string
  name: string
  report: string
  format: 'pdf' | 'xlsx' | 'docx'
}

export interface ExportDefinition {
  id: string
  name: string
  fields: string[]
  format: 'csv' | 'xlsx' | 'json'
}

export interface ViewProps<T = any> {
  view: ViewDefinition
  data?: T[]
  loading?: boolean
  error?: Error | null
  selectedIds?: string[]
  onSelect?: (ids: string[]) => void
  onCreate?: () => void
  onEdit?: (id: string, data: T) => void
  onDelete?: (ids: string[]) => void
  onAction?: (action: ActionDefinition, ids: string[]) => void
  onSearch?: (query: string) => void
  onFilter?: (filters: any) => void
  onSort?: (field: string, order: 'asc' | 'desc') => void
  onPageChange?: (page: number, limit: number) => void
  children?: ReactNode
}

export interface FormViewProps<T = any> extends ViewProps<T> {
  mode: 'create' | 'edit' | 'view'
  record?: T
  onSave?: (data: T) => void
  onCancel?: () => void
  onFieldChange?: (field: string, value: any) => void
}

export interface ListViewColumn {
  field: string
  header: string
  type?: string
  width?: string | number
  sortable?: boolean
  filterable?: boolean
  editable?: boolean
  renderer?: (value: any, record: any) => ReactNode
  editor?: (value: any, onChange: (val: any) => void) => ReactNode
}

export interface KanbanColumn {
  id: string
  title: string
  color?: string
  wip?: number
  collapsed?: boolean
}

export interface CalendarEvent {
  id: string
  title: string
  start: Date
  end: Date
  allDay?: boolean
  color?: string
  resource?: any
}

export interface GraphDataPoint {
  name: string
  value: number
  category?: string
  color?: string
}

export interface PivotData {
  rows: string[]
  columns: string[]
  values: string[]
  aggregator?: 'sum' | 'avg' | 'count' | 'min' | 'max'
  data: any[]
}

/**
 * Smart button definition — renders stat buttons in form headers
 * showing related record counts with navigation.
 */
export interface SmartButtonDefinition {
  label: string
  icon?: string
  model: string
  domain: Domain
  viewType?: string
  color?: string
}

/**
 * Workflow state definition for StatusBar rendering.
 * Propagated from model's `static workflow` by viewEnricher.
 */
export interface WorkflowStateDefinition {
  label: string
  sequence?: number
  color?: string
}

export interface WorkflowDefinition {
  field: string
  states: Record<string, WorkflowStateDefinition>
}

// ===== Kanban Display Modes =====

export type KanbanDisplayMode = 'pipeline' | 'grid' | 'board'

// ===== Advanced Filter Types =====

export interface FilterCondition {
  field: string
  operator: string
  value: any
}

export interface FilterGroup {
  operator: 'AND' | 'OR'
  conditions: FilterCondition[]
  groups: FilterGroup[]
}

export interface SavedFilterV2 {
  id: string
  name: string
  icon?: string
  color?: string
  pinned?: boolean
  /** Simple filters (predefined filter id + auto-filter values) */
  quickFilter?: string
  autoFilters?: Record<string, string>
  /** Advanced filter groups */
  advanced?: FilterGroup
}

// ===== Dynamic Tabs =====

export interface DynamicTabDefinition {
  sourceModel: string
  displayField: string
  filterField: string
  orderBy?: string
  domain?: Domain
  content: GroupDefinition[]
}

// ===== Dashboard Types =====

export type AggregateFunction = 'count' | 'sum' | 'avg' | 'min' | 'max'
export type WidgetValueFormat = 'number' | 'currency' | 'percent' | 'integer'

export interface MeasureDefinition {
  field: string
  fn: AggregateFunction
  label?: string
  alias?: string
}

/** All supported widget kinds. Adding a new one means: extend this
 *  union, add the discriminated interface below, build the React
 *  component, and register it in WidgetContainer + the gallery list.
 *
 *  The `custom` kind is the unbounded escape hatch — points at a
 *  component registered with `registerDashboardWidget()` so admins can
 *  ship their own React widgets without touching this file. */
export type WidgetType =
  | 'metric'      // single number with optional icon
  | 'kpi'         // metric + trend vs comparison period
  | 'gauge'       // radial progress against a target
  | 'sparkline'   // tiny inline trend line
  | 'chart'       // bar / line / pie / area / donut
  | 'list'        // top-N records
  | 'text'        // markdown-style note block
  | 'divider'     // section heading separator
  | 'iframe'      // embed external URL
  | 'custom'      // arbitrary registered React component

interface WidgetBase {
  id: string
  type: WidgetType
  /** Source model — required for data widgets, ignored by text/divider/iframe. */
  model?: string
  domain?: Domain
  /** Legacy 12-column hints, retained so static definitions still work.
   *  In dynamic mode the layout grid stores `{x, y, w, h}` instead. */
  colspan?: number
  rowspan?: number
  /** Grid-layout coords for the dynamic editor. Optional — layouts are
   *  also persisted separately under `definition.layout`. */
  x?: number
  y?: number
  w?: number
  h?: number
  /** Min/max sizes for resize handles. */
  minW?: number
  minH?: number
  maxW?: number
  maxH?: number
  title?: string
  subtitle?: string
  color?: string
}

export interface MetricWidget extends WidgetBase {
  type: 'metric'
  model: string
  measure: MeasureDefinition
  format?: WidgetValueFormat
  icon?: string
}

export interface KpiWidget extends WidgetBase {
  type: 'kpi'
  model: string
  measure: MeasureDefinition
  format?: WidgetValueFormat
  icon?: string
  /** Trend comparison — "vs previous period" with the same length window. */
  comparison?: {
    field: string                 // date field to derive the prior window from
    period?: 'day' | 'week' | 'month' | 'quarter' | 'year'
  }
  /** Optional manual target — drawn as a thin progress line under the value. */
  target?: number
}

export interface GaugeWidget extends WidgetBase {
  type: 'gauge'
  model: string
  measure: MeasureDefinition
  format?: WidgetValueFormat
  min?: number
  max: number                     // upper bound of the gauge arc
  thresholds?: Array<{ value: number; color: string }>
  icon?: string
}

export interface SparklineWidget extends WidgetBase {
  type: 'sparkline'
  model: string
  measure: MeasureDefinition
  groupBy: string                 // typically a date field bucketed by day/week/month
  format?: WidgetValueFormat
  /** Bucket size when groupBy is a date field. */
  interval?: 'day' | 'week' | 'month' | 'quarter' | 'year'
  /** Show a tiny label of the latest value next to the line. */
  showCurrent?: boolean
}

export interface ChartWidget extends WidgetBase {
  type: 'chart'
  model: string
  chartType: 'bar' | 'line' | 'pie' | 'area' | 'donut' | 'horizontal_bar'
  groupBy: string
  /** Optional secondary grouping for stacked / grouped bars. */
  secondaryGroupBy?: string
  measure: MeasureDefinition
  /** Multi-measure charts — when provided, `measure` is ignored. */
  measures?: MeasureDefinition[]
  format?: WidgetValueFormat
  limit?: number
  orderBy?: 'value_asc' | 'value_desc' | 'label_asc' | 'label_desc'
  showLegend?: boolean
  showGrid?: boolean
  stacked?: boolean
}

export interface ListDashboardWidget extends WidgetBase {
  type: 'list'
  model: string
  fields: string[]
  limit?: number
  orderBy?: string[]
}

export interface TextWidget extends WidgetBase {
  type: 'text'
  content: string                 // markdown-ish: bold, italic, lists, links
  textAlign?: 'left' | 'center' | 'right'
  variant?: 'default' | 'callout' | 'muted'
}

export interface DividerWidget extends WidgetBase {
  type: 'divider'
  label?: string                  // optional heading text
}

export interface IframeWidget extends WidgetBase {
  type: 'iframe'
  url: string
  /** Sandbox flags — defaults to a permissive but no-top-navigation set. */
  sandbox?: string
  allow?: string
}

export interface CustomWidget extends WidgetBase {
  type: 'custom'
  /** Component key registered via `registerDashboardWidget(key, Comp)`. */
  component: string
  /** Arbitrary props forwarded to the custom component. Anything JSON
   *  — strings, numbers, arrays, nested objects. The component is
   *  responsible for validating its own props at runtime. */
  props?: Record<string, any>
}

export type DashboardWidgetDefinition =
  | MetricWidget
  | KpiWidget
  | GaugeWidget
  | SparklineWidget
  | ChartWidget
  | ListDashboardWidget
  | TextWidget
  | DividerWidget
  | IframeWidget
  | CustomWidget

export interface DashboardFilterDefinition {
  field: string
  type: 'daterange' | 'selection' | 'many2one' | 'boolean'
  label: string
  model?: string
  defaultValue?: any
  options?: Array<{ value: string; label: string }>
}

/** Persisted positions for a single dashboard. Keyed by widget id. */
export interface DashboardLayoutItem {
  i: string                       // widget id (react-grid-layout convention)
  x: number
  y: number
  w: number
  h: number
  minW?: number
  minH?: number
  maxW?: number
  maxH?: number
}

export interface DashboardDefinition {
  id: string
  name: string
  type: 'dashboard'
  model?: string
  widgets: DashboardWidgetDefinition[]
  filters?: DashboardFilterDefinition[]
  refreshInterval?: number
  /** Default layout — overlaid on the per-widget `x/y/w/h` fields and
   *  superseded by the user's saved layout when present. */
  layout?: DashboardLayoutItem[]
  /** Total columns in the grid. 12 by default; bump to 24 for tighter
   *  layouts. The grid is responsive — wider on `lg`, narrower on `xs`. */
  cols?: number
  /** Height in pixels of one grid row. Default 80px. */
  rowHeight?: number
  /** When true the dashboard renders read-only — no edit toggle shown. */
  readonly?: boolean
}