export interface AgentContext {
  intent?: string
  projectCode?: string
  models: ModelSpec[]
  views: ViewSpec[]
  menus: MenuSpec[]
  actions: ActionSpec[]
  dataFiles: string[]
  viewExtensions: ViewExtensionSpec[]
  modelExtensions: ModelExtensionSpec[]
  routes: RouteSpec[]
  crons: CronSpec[]
  decisions: string[]
  existingModules: string[]
  existingModels: string[]
}

export interface ModelSpec {
  className: string
  tableName: string
  fields: Record<string, any>
  relations?: Record<string, any>
  indexes?: Array<{ columns: string[] }>
  workflow?: any
  hooks?: string[]
}

export interface ViewSpec {
  id: string
  name: string
  model: string
  type: string
  module: string
  is_default: boolean
  definition: Record<string, any>
}

export interface MenuSpec {
  name: string
  code: string
  icon?: string
  sequence: number
  model?: string
  view_id?: string
  view_type?: string
  metadata?: Record<string, any>
  children?: MenuSpec[]
}

export interface ActionSpec {
  name: string
  code: string
  model: string
  method: string
  multi?: boolean
  states?: string[]
  icon?: string
  confirm?: string
}

export interface ViewExtensionSpec {
  id: string
  inherit_id: string
  module: string
  targetModel: string
  fileName: string
}

export interface RouteSpec {
  method: string
  path: string
  handlerName: string
  auth: boolean
}

export interface ModelExtensionSpec {
  module: string
  targetTable: string
  targetClass: string
  fileName: string
  fields: string[]
  hooks: string[]
}

export interface CronSpec {
  code: string
  schedule: string
  targetModel: string
  targetAction: string
}

export interface SkillResult {
  success: boolean
  artifacts: Array<{
    type: string
    name: string
    filePath: string
    content: string
    language: string
  }>
  contextUpdates?: Partial<AgentContext>
  message?: string
}

export abstract class BaseSkill {
  abstract readonly name: string
  abstract readonly description: string
  abstract readonly inputSchema: Record<string, any>

  abstract execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult>
}
