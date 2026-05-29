import fs from 'fs'
import path from 'path'
import { MCPServer, type MCPToolResult } from './MCPServer'
import { ModuleLoader } from '../module/ModuleLoader'
import { ModuleValidationEngine } from '../module/validation/ModuleValidationEngine'
import { ModelRegistry } from '../model/registry'

/**
 * ModuleAuthoringTools — the verbs an AI agent uses to *build*
 * Buildlish, not just read it.
 *
 * The default MCPServer surfaces CRUD over every registered model
 * (records in / records out). These tools sit one level above:
 *
 *   - inspect what's installed (`module_list`, `module_info`)
 *   - manage lifecycle (`module_install`, `module_uninstall`,
 *     `module_upgrade`, `module_reload`, `module_validate`)
 *   - author new modules (`module_scaffold`, `module_add_model`,
 *     `module_add_menu`)
 *
 * "From sentence to software" requires the authoring side — Cursor /
 * Claude Desktop sends a sentence, the agent calls `module_scaffold`
 * + `module_add_model` + `module_install`, and the user has a
 * working module without ever touching the file tree.
 *
 * Safety: everything that writes to disk or mutates a deployed module
 * is marked `requiresApproval`. The MCP transport surfaces that to the
 * client, which is expected to prompt the human. Inputs that become
 * filesystem paths are validated against `IDENT_RE` so a tool call
 * can't escape `modulesPath`.
 */

/** Matches snake_case identifiers safe for use in filenames + table names. */
const IDENT_RE = /^[a-z][a-z0-9_]*$/

function ok(text: string): MCPToolResult {
  return { content: [{ type: 'text', text }] }
}

function err(text: string): MCPToolResult {
  return { content: [{ type: 'text', text }], isError: true }
}

function pascalCase(s: string): string {
  return s
    .split(/[_\-\s]+/)
    .filter((p): p is string => p.length > 0)
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join('')
}

function ensureIdent(name: string, kind: string): string | null {
  if (!IDENT_RE.test(name)) {
    return `Invalid ${kind} "${name}" — must match /^[a-z][a-z0-9_]*$/`
  }
  return null
}

function resolveModulePath(loader: ModuleLoader, code: string): string {
  return path.join(loader.getModulesPath(), code)
}

function readManifest(modulePath: string): any {
  const p = path.join(modulePath, 'manifest.json')
  if (!fs.existsSync(p)) throw new Error(`manifest.json not found at ${p}`)
  return JSON.parse(fs.readFileSync(p, 'utf8'))
}

function writeManifest(modulePath: string, manifest: any): void {
  fs.writeFileSync(
    path.join(modulePath, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n',
    'utf8',
  )
}

// ── Scaffold templates ──

function manifestTemplate(opts: {
  code: string
  name: string
  description: string
  category?: string
  appIcon?: string
  appColor?: string
}): any {
  return {
    name: opts.name,
    code: opts.code,
    version: '0.1.0',
    description: opts.description,
    category: opts.category || 'Custom',
    system: false,
    moduleClass: `${pascalCase(opts.code)}Module`,
    entryPoint: './index.ts',
    dependencies: ['base'],
    models: [],
    app: {
      icon: opts.appIcon || 'box',
      color: opts.appColor || '#6366f1',
      sequence: 100,
      category: opts.category || 'Custom',
      description: opts.description,
    },
  }
}

function packageJsonTemplate(code: string): string {
  return JSON.stringify(
    {
      name: `@buildlish/module-${code}`,
      version: '0.1.0',
      private: true,
      type: 'commonjs',
      main: './index.ts',
      dependencies: {
        '@buildlish/core': 'workspace:*',
      },
    },
    null,
    2,
  ) + '\n'
}

function entryPointTemplate(code: string): string {
  const cls = `${pascalCase(code)}Module`
  return `import type { Express } from 'express'
import { registerAll } from './models'

export class ${cls} {
  async initialize(): Promise<void> {
    await registerAll()
  }

  async generateApis(_app: Express): Promise<void> {
    // Auto-API generation is handled by ModuleLoader for registered models.
  }
}

export default ${cls}
`
}

function modelsIndexTemplate(): string {
  return `// Models for this module are registered here.
// Each new file added by \`module_add_model\` is appended to this index.

export const registerAll = async (): Promise<void> => {
  // (no models yet — call \`module_add_model\` to add one)
}
`
}

function menusIndexTemplate(): string {
  return `import type { MenuDefinition } from '@buildlish/core'

/**
 * Top-level menus contributed by this module. Each entry becomes a
 * nav item under its app shell.
 */
export const menus: MenuDefinition[] = []
`
}

function modelFileTemplate(opts: {
  className: string
  tableName: string
  description: string
  module: string
}): string {
  return `import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: '${opts.tableName}',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  ai: {
    description: ${JSON.stringify(opts.description)},
    module: '${opts.module}',
    nameField: 'name',
    summaryFields: ['name', 'createdAt'],
  },
})
export class ${opts.className} extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }
}
`
}

// ── Tool registration ──

/**
 * Register the module-authoring toolset on the shared MCPServer.
 * Call once during boot, after `MCPServer.build()` has populated the
 * model-CRUD layer.
 */
export function registerModuleAuthoringTools(): void {
  // ── list ──
  MCPServer.registerTool(
    {
      name: 'module_list',
      description: 'List all installed Buildlish modules with their code, version, status, and registered tables.',
      inputSchema: { type: 'object', properties: {} },
    },
    async () => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const modules = loader.getLoadedModules().map(m => ({
        code: m.manifest.code,
        name: m.manifest.name,
        version: m.manifest.version,
        category: m.manifest.category,
        system: m.manifest.system,
        status: m.status,
        models: m.models || [],
        dependencies: m.manifest.dependencies || [],
      }))
      return ok(JSON.stringify(modules, null, 2))
    },
  )

  // ── info ──
  MCPServer.registerTool(
    {
      name: 'module_info',
      description: 'Get the full manifest and registered model schemas for a single installed module.',
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string', description: 'Module code (e.g. "crm")' } },
        required: ['code'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const code = String(args.code || '')
      const mod = loader.getModule(code)
      if (!mod) return err(`Module "${code}" is not installed.`)
      const schemas: Record<string, any> = {}
      for (const table of mod.models || []) {
        const Model = ModelRegistry.get(table)
        if (Model) schemas[table] = (Model as any).schema
      }
      return ok(JSON.stringify({ manifest: mod.manifest, status: mod.status, schemas }, null, 2))
    },
  )

  // ── install ──
  MCPServer.registerTool(
    {
      name: 'module_install',
      description: 'Install a module by code (runs its full lifecycle, creates tables, seeds views/menus). Module must exist on disk.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string', description: 'Module code' } },
        required: ['code'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const result = await loader.installModule(String(args.code))
      return result.success ? ok(result.message) : err(result.message)
    },
  )

  // ── uninstall ──
  MCPServer.registerTool(
    {
      name: 'module_uninstall',
      description: 'Uninstall a module: drops its tables, removes seeded data, deregisters models. Destructive.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string' } },
        required: ['code'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const result = await loader.uninstallModule(String(args.code))
      return result.success ? ok(result.message) : err(result.message)
    },
  )

  // ── upgrade ──
  MCPServer.registerTool(
    {
      name: 'module_upgrade',
      description: 'Re-read the manifest, apply DDL diffs, and re-seed views/menus/data for one module.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string' } },
        required: ['code'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const result = await loader.upgradeModule(String(args.code))
      return result.success ? ok(result.message) : err(result.message)
    },
  )

  // ── reload all ──
  MCPServer.registerTool(
    {
      name: 'module_reload',
      description: 'Reload every non-system, non-first/last module. Discovers new ones on disk and upgrades existing ones.',
      requiresApproval: true,
      inputSchema: { type: 'object', properties: {} },
    },
    async () => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const result = await loader.reloadModules()
      return ok(JSON.stringify(result, null, 2))
    },
  )

  // ── validate ──
  MCPServer.registerTool(
    {
      name: 'module_validate',
      description: 'Run all validators (views, menus, actions, data files) against a module and return any errors/warnings.',
      inputSchema: {
        type: 'object',
        properties: { code: { type: 'string' } },
        required: ['code'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const code = String(args.code)
      if (ensureIdent(code, 'module code')) return err(ensureIdent(code, 'module code')!)
      const modulePath = resolveModulePath(loader, code)
      const manifestPath = path.join(modulePath, 'manifest.json')
      if (!fs.existsSync(manifestPath)) return err(`Module "${code}" not found on disk at ${modulePath}`)
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
      const report = await ModuleValidationEngine.validate(manifest, modulePath, {})
      return ok(JSON.stringify(report, null, 2))
    },
  )

  // ── scaffold ──
  MCPServer.registerTool(
    {
      name: 'module_scaffold',
      description: 'Create a new empty Buildlish module on disk (manifest, package.json, entry point, models/menus stubs). Run `module_install` after to bring it live.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: {
          code: { type: 'string', description: 'snake_case identifier (e.g. "support_tickets")' },
          name: { type: 'string', description: 'Display name (e.g. "Support Tickets")' },
          description: { type: 'string', description: 'One-line description shown in the app launcher' },
          category: { type: 'string', description: 'App category — e.g. "Sales", "Operations", "Technical"' },
          appIcon: { type: 'string', description: 'lucide-react icon name (default "box")' },
          appColor: { type: 'string', description: 'Hex color for the app tile (default "#6366f1")' },
        },
        required: ['code', 'name', 'description'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const code = String(args.code)
      const identErr = ensureIdent(code, 'module code')
      if (identErr) return err(identErr)
      const modulePath = resolveModulePath(loader, code)
      if (fs.existsSync(modulePath)) return err(`Module directory already exists: ${modulePath}`)

      fs.mkdirSync(modulePath, { recursive: true })
      fs.mkdirSync(path.join(modulePath, 'models'))
      fs.mkdirSync(path.join(modulePath, 'menus'))

      writeManifest(modulePath, manifestTemplate({
        code,
        name: String(args.name),
        description: String(args.description),
        category: args.category ? String(args.category) : undefined,
        appIcon: args.appIcon ? String(args.appIcon) : undefined,
        appColor: args.appColor ? String(args.appColor) : undefined,
      }))
      fs.writeFileSync(path.join(modulePath, 'package.json'), packageJsonTemplate(code), 'utf8')
      fs.writeFileSync(path.join(modulePath, 'index.ts'), entryPointTemplate(code), 'utf8')
      fs.writeFileSync(path.join(modulePath, 'models', 'index.ts'), modelsIndexTemplate(), 'utf8')
      fs.writeFileSync(path.join(modulePath, 'menus', 'index.ts'), menusIndexTemplate(), 'utf8')

      return ok(`Scaffolded module "${code}" at ${modulePath}.\nNext: call module_add_model to add a model, then module_install to bring it live.`)
    },
  )

  // ── add model ──
  MCPServer.registerTool(
    {
      name: 'module_add_model',
      description: 'Add a new BaseModel file to a module and wire it into models/index.ts. Module must already be scaffolded but does not need to be installed.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: {
          module: { type: 'string', description: 'Module code (must exist on disk)' },
          tableName: { type: 'string', description: 'snake_case table name (e.g. "support_ticket")' },
          description: { type: 'string', description: 'One-line description used by AI for context' },
          className: { type: 'string', description: 'Optional override; defaults to PascalCase of tableName' },
        },
        required: ['module', 'tableName', 'description'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const moduleCode = String(args.module)
      const tableName = String(args.tableName)
      const description = String(args.description)
      const moduleIdentErr = ensureIdent(moduleCode, 'module code')
      if (moduleIdentErr) return err(moduleIdentErr)
      const tableIdentErr = ensureIdent(tableName, 'tableName')
      if (tableIdentErr) return err(tableIdentErr)

      const className = args.className ? String(args.className) : pascalCase(tableName)
      if (!/^[A-Z][A-Za-z0-9]*$/.test(className)) return err(`Invalid className "${className}"`)

      const modulePath = resolveModulePath(loader, moduleCode)
      const manifestPath = path.join(modulePath, 'manifest.json')
      if (!fs.existsSync(manifestPath)) return err(`Module "${moduleCode}" not scaffolded — call module_scaffold first.`)

      const modelsDir = path.join(modulePath, 'models')
      if (!fs.existsSync(modelsDir)) fs.mkdirSync(modelsDir)
      const modelFile = path.join(modelsDir, `${className}.model.ts`)
      if (fs.existsSync(modelFile)) return err(`Model file already exists: ${modelFile}`)

      fs.writeFileSync(
        modelFile,
        modelFileTemplate({ className, tableName, description, module: moduleCode }),
        'utf8',
      )

      // Append registration to models/index.ts. Replace the entire stub
      // when this is the first model, otherwise add an import + register
      // line via a marker-based update.
      const indexPath = path.join(modelsDir, 'index.ts')
      const existing = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : ''
      const hasStub = existing.includes('(no models yet')
      if (hasStub || !existing.trim()) {
        const next = `import { ModelRegistry } from '@buildlish/core'
import { ${className} } from './${className}.model'

export { ${className} } from './${className}.model'

export const registerAll = async (): Promise<void> => {
  ModelRegistry.register(${className}.getTableName(), ${className})
}
`
        fs.writeFileSync(indexPath, next, 'utf8')
      } else {
        let next = existing
        if (!next.includes(`from './${className}.model'`)) {
          next = `import { ${className} } from './${className}.model'\n` + next
          next = next.replace(
            /export const registerAll[^{]*\{\s*/,
            (m) => m + `  ModelRegistry.register(${className}.getTableName(), ${className})\n`,
          )
          // Also add the public re-export alongside any existing ones.
          const exportLine = `export { ${className} } from './${className}.model'`
          if (!next.includes(exportLine)) {
            next = next.replace(/(\n)(export const registerAll)/, `\n${exportLine}\n$2`)
          }
        }
        fs.writeFileSync(indexPath, next, 'utf8')
      }

      // Mirror in manifest.json so the loader knows which tables this module owns.
      const manifest = readManifest(modulePath)
      manifest.models = Array.from(new Set([...(manifest.models || []), tableName]))
      writeManifest(modulePath, manifest)

      return ok(`Added model "${className}" (table "${tableName}") to module "${moduleCode}".\nNext: call module_upgrade (or module_install if first time) to apply.`)
    },
  )

  // ── add menu ──
  MCPServer.registerTool(
    {
      name: 'module_add_menu',
      description: 'Append a top-level menu entry to a module\'s menus/index.ts. Use this to expose a model as a nav item.',
      requiresApproval: true,
      inputSchema: {
        type: 'object',
        properties: {
          module: { type: 'string', description: 'Module code' },
          code: { type: 'string', description: 'Menu code (snake_case, unique within module)' },
          name: { type: 'string', description: 'Display name shown in the sidebar' },
          icon: { type: 'string', description: 'lucide-react icon name', default: 'list' },
          model: { type: 'string', description: 'Table name this menu opens (optional)' },
          viewType: { type: 'string', enum: ['list', 'form', 'kanban', 'calendar', 'grid'], default: 'list' },
          sequence: { type: 'integer', default: 10 },
        },
        required: ['module', 'code', 'name'],
      },
    },
    async (args) => {
      const loader = ModuleLoader.getInstance()
      if (!loader) return err('ModuleLoader not initialized')
      const moduleCode = String(args.module)
      const menuCode = String(args.code)
      const idA = ensureIdent(moduleCode, 'module code')
      if (idA) return err(idA)
      const idB = ensureIdent(menuCode, 'menu code')
      if (idB) return err(idB)

      const modulePath = resolveModulePath(loader, moduleCode)
      if (!fs.existsSync(modulePath)) return err(`Module "${moduleCode}" not found.`)
      const menusDir = path.join(modulePath, 'menus')
      if (!fs.existsSync(menusDir)) fs.mkdirSync(menusDir)
      const indexPath = path.join(menusDir, 'index.ts')
      const existing = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : menusIndexTemplate()

      const entry = {
        name: String(args.name),
        code: menuCode,
        icon: args.icon ? String(args.icon) : 'list',
        sequence: typeof args.sequence === 'number' ? args.sequence : 10,
        ...(args.model ? { model: String(args.model) } : {}),
        ...(args.viewType ? { view_type: String(args.viewType) } : {}),
      }

      // Inject before the closing `]` of the menus array.
      const literal = JSON.stringify(entry, null, 2)
        .split('\n')
        .map((l, i) => i === 0 ? `  ${l}` : `  ${l}`)
        .join('\n')
      let next: string
      if (existing.includes('export const menus: MenuDefinition[] = []')) {
        next = existing.replace(
          'export const menus: MenuDefinition[] = []',
          `export const menus: MenuDefinition[] = [\n${literal},\n]`,
        )
      } else if (/export const menus: MenuDefinition\[\] = \[/.test(existing)) {
        next = existing.replace(
          /export const menus: MenuDefinition\[\] = \[/,
          (m) => `${m}\n${literal},`,
        )
      } else {
        next = existing + `\n${menusIndexTemplate()}\n` // recover
        next = next.replace(
          'export const menus: MenuDefinition[] = []',
          `export const menus: MenuDefinition[] = [\n${literal},\n]`,
        )
      }
      fs.writeFileSync(indexPath, next, 'utf8')

      return ok(`Added menu "${menuCode}" to module "${moduleCode}". Run module_upgrade to re-seed.`)
    },
  )
}
