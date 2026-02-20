import { ReactNode } from 'react'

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
  domain?: Array<any>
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
  actions?: ActionDefinition[]
}

export interface FieldDefinition {
  type: string
  string?: string
  required?: boolean
  readonly?: boolean
  invisible?: boolean
  help?: string
  placeholder?: string
  widget?: string
  options?: Record<string, any>
  domain?: Array<any>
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
  domain: Array<any>
  context?: Record<string, any>
  groupBy?: string[]
  default?: boolean
  separator?: boolean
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
  domain?: Array<any>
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