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
  string?: string
  columns?: number
  fields: string[]
}

export interface TabDefinition {
  name: string
  groups: GroupDefinition[]
}

export interface LayoutDefinition {
  header?: GroupDefinition[]
  tabs?: TabDefinition[]
  footer?: GroupDefinition[]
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
