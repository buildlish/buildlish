export interface AppDefinition {
  name?: string
  icon: string
  color: string
  sequence: number
  category: string
  description: string
}

export interface MenuDefinition {
  name: string
  code: string
  icon: string
  sequence: number
  metadata?: Record<string, any>
  model?: string
  view_id?: string
  view_type?: string
  children?: MenuDefinition[]
}

export interface ModuleManifest {
  name: string
  code: string
  version: string
  description?: string
  author?: string
  category?: string
  system: boolean
  loadOrder?: 'first' | 'normal' | 'last'
  moduleClass: string | null
  entryPoint?: string
  initFunction?: string
  dependencies?: string[]
  keywords?: string[]
  app?: AppDefinition
  menus?: MenuDefinition[]
  menus_app?: string
  models?: string[]
  data?: string[]
  demo?: string[]
  /** AI agent — module-level specialized agent for multi-agent graph */
  agent?: {
    name: string
    description: string
    handles: string[]
    models: string[]
    entryPoint: string
  }
  /** AI context providers — declares what cross-module context this module can provide */
  contextProviders?: Array<{
    /** Target model table name this module provides context for */
    provides: string
    sections: Array<{
      key: string
      label: string
      model: string
      domain: any[]
      summary?: { count?: boolean; fields?: string[] }
      limit?: number
      orderBy?: string[]
      priority?: number
      icon?: string
      color?: string
    }>
  }>
}

export interface DataRecord {
  xmlid: string
  [key: string]: any
}

export interface DataFile {
  model: string
  noupdate?: boolean
  records: DataRecord[]
}

export interface LoadedModule {
  manifest: ModuleManifest
  path: string
  instance: any
  status: 'loaded' | 'initialized' | 'apis_generated' | 'seeded' | 'failed'
  error?: string
  /** Table names registered by this module (discovered during loading) */
  models?: string[]
}

export interface ModuleLoaderOptions {
  modulesPath: string
  addonsPath?: string
  enableValidation?: boolean
  syncToDatabase?: boolean
  /** Module definition validation options. Default: lenient mode. */
  validationOptions?: import('./validation/types').ValidationOptions
}
