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
  /** Odoo-style: when `true`, this module shows in the App Launcher as a
   *  top-level app. Defaults to `true` if an `app` block is present and
   *  the module is not an extension (no `extends` declared). Set
   *  explicitly to override. Mutually exclusive in spirit with `extends`:
   *  a module that extends another app is not itself a launcher tile. */
  application?: boolean
  /** Inheritance/extension target — list of app codes whose menus, views,
   *  or models this module augments. A module with `extends: ["base"]`
   *  injects its menus into the Settings app rather than rendering its
   *  own launcher tile. Resolves `application` to `false` by default. */
  extends?: string[]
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
  /** Parent module code when this is a sub-module discovered under `modules/{parent}/modules/`.
   *  Auto-populated by ModuleLoader from the directory layout — do NOT set in manifest.json. */
  parent?: string
  /** Absolute filesystem path to the module directory.
   *  Auto-populated by ModuleLoader during discovery — do NOT set in manifest.json.
   *  Required for sub-modules because `path.join(modulesPath, code)` doesn't work
   *  when the code is namespaced (e.g. `operations.products`). */
  path?: string
  /** Opt-in nested-submodule scanning. When `true`, the loader also scans
   *  `./modules/` inside this module for child manifests. Children inherit
   *  load-order context and prepend the parent's code to their own. */
  submodules?: boolean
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
  /** Where uninstall backups are written. Default: `{cwd}/backups/uninstall`.
   *  Each uninstall creates a fresh `{moduleCode}-{ISO_timestamp}/` subdir
   *  with JSONL row dumps + a manifest, before tables are dropped. */
  backupPath?: string
}
