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
  data?: string[]
  demo?: string[]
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
}

export interface ModuleLoaderOptions {
  modulesPath: string
  addonsPath?: string
  enableValidation?: boolean
  syncToDatabase?: boolean
}
