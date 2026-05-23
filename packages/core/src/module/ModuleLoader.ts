import type { Express } from 'express'
import { Logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import { DDLManager } from '../model/base/DDLManager'
import { db } from '../database/connection'
import type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile } from './types'
import { ModuleValidationEngine } from './validation'
import fs from 'fs'
import path from 'path'

export type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile, DataRecord, MenuDefinition } from './types'

const logger = new Logger()

export class ModuleLoader {
  private static instance: ModuleLoader
  private modules = new Map<string, LoadedModule>()
  private options: ModuleLoaderOptions
  private app: Express | null = null

  private constructor(options: ModuleLoaderOptions) {
    this.options = options
  }

  static getInstance(options?: ModuleLoaderOptions): ModuleLoader {
    if (!this.instance && options) {
      this.instance = new ModuleLoader(options)
    }
    return this.instance
  }

  getApp(): Express | null {
    return this.app
  }

  // ── Public API ──

  getModule(code: string): LoadedModule | undefined {
    return this.modules.get(code)
  }

  getLoadedModules(): LoadedModule[] {
    return Array.from(this.modules.values())
  }

  isModuleActive(code: string): boolean {
    const mod = this.modules.get(code)
    return !!mod && mod.status === 'seeded'
  }

  /**
   * Dynamic import with cache-busting. Node.js caches import() results,
   * so file changes aren't picked up on subsequent calls. Appending a
   * unique query string forces Node to treat it as a new module.
   */
  private async freshImport(filePath: string): Promise<any> {
    const absPath = path.resolve(filePath)
    // For CommonJS modules cached via require()
    try {
      const resolved = require.resolve(absPath)
      delete require.cache[resolved]
    } catch {
      // Not in require cache — fine
    }
    // Cache-busting query string for ESM import()
    return import(`${absPath}?t=${Date.now()}`)
  }

  // ── Install / Upgrade / Reload ──

  /**
   * Install a single module by code. Discovers it from filesystem,
   * runs the full lifecycle, and syncs to DB.
   */
  async installModule(code: string, app?: Express): Promise<{ success: boolean; message: string }> {
    const expressApp = app || this.app
    if (!expressApp) {
      return { success: false, message: 'Express app not available. Server must be started first.' }
    }

    if (this.modules.has(code) && this.modules.get(code)!.status === 'seeded') {
      return { success: false, message: `Module "${code}" is already loaded` }
    }

    // Discover from filesystem
    const manifests = await this.discover()
    const manifest = manifests.find(m => m.code === code)
    if (!manifest) {
      return { success: false, message: `Module "${code}" not found on filesystem` }
    }

    // Check dependencies are loaded
    for (const dep of manifest.dependencies || []) {
      if (!this.modules.has(dep) || this.modules.get(dep)!.status !== 'seeded') {
        return { success: false, message: `Dependency "${dep}" is not loaded. Install it first.` }
      }
    }

    try {
      await this.loadAndInit(manifest, expressApp)
      await this.syncModulesToDatabase([manifest])

      const loaded = this.modules.get(code)
      if (loaded && loaded.status === 'seeded') {
        // Mark as installed + active in DB
        const ModuleModel = ModelRegistry.getAllModels().get('modules')
        if (ModuleModel) {
          try {
            const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
            if (existing.length > 0) {
              await ModuleModel.update(existing[0].id, {
                status: 'installed',
                isActive: true,
                installDate: new Date(),
              })
            }
          } catch {}
        }
        logger.info(`Module "${code}" installed successfully`)
        return { success: true, message: `Module "${code}" installed and loaded successfully` }
      }

      return { success: false, message: loaded?.error || `Module "${code}" failed to initialize` }
    } catch (e: any) {
      return { success: false, message: e.message || String(e) }
    }
  }

  /**
   * Upgrade a module: re-read manifest, run createAllTables for schema changes,
   * and re-seed views/menus/data.
   */
  async upgradeModule(code: string, app?: Express): Promise<{ success: boolean; message: string }> {
    const expressApp = app || this.app
    if (!expressApp) {
      return { success: false, message: 'Express app not available' }
    }

    const loaded = this.modules.get(code)
    if (!loaded) {
      return { success: false, message: `Module "${code}" is not loaded. Install it first.` }
    }

    // Resolve module path — check both modulesPath and addonsPath
    const modulePath = this.resolveModulePath(code)
    if (!modulePath) {
      return { success: false, message: `Module directory not found for "${code}"` }
    }

    // Re-read manifest from filesystem (pick up changes)
    const freshManifest = this.readManifest(modulePath, code)
    if (!freshManifest) {
      return { success: false, message: `Cannot read manifest for "${code}"` }
    }

    try {
      // Update manifest on loaded module
      loaded.manifest = freshManifest

      // Re-import module entry point to pick up new/changed models
      if (freshManifest.moduleClass || freshManifest.initFunction) {
        const entryPoint = freshManifest.entryPoint || './index.ts'
        const entryPath = path.join(modulePath, entryPoint)
        if (fs.existsSync(entryPath)) {
          await this.freshImport(entryPath)
        }
      }

      // Re-run createAllTables to pick up schema changes
      const { BaseModel } = await import('../model/BaseModel.js')
      await BaseModel.createAllTables()

      // Re-seed app, menus, views, data
      await this.seedFromManifest(freshManifest, modulePath)

      // Update DB record
      await this.syncModulesToDatabase([freshManifest])
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (ModuleModel) {
        const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
        if (existing.length > 0) {
          await ModuleModel.update(existing[0].id, { updateDate: new Date() })
        }
      }

      logger.info(`Module "${code}" upgraded successfully`)
      return { success: true, message: `Module "${code}" upgraded successfully` }
    } catch (e: any) {
      logger.error(`Module "${code}" upgrade failed: ${e.message}`)
      return { success: false, message: e.message || String(e) }
    }
  }

  /**
   * Resolve the filesystem path for a module by code.
   * Checks modulesPath first, then addonsPath.
   */
  private resolveModulePath(code: string): string | null {
    const primary = path.join(this.options.modulesPath, code)
    if (fs.existsSync(primary)) return primary

    if (this.options.addonsPath) {
      const addon = path.join(this.options.addonsPath, code)
      if (fs.existsSync(addon)) return addon
    }

    // Check the loaded module's stored path
    const loaded = this.modules.get(code)
    if (loaded?.path && fs.existsSync(loaded.path)) return loaded.path

    return null
  }

  /**
   * Reload all modules: discover new ones and upgrade existing ones.
   */
  async reloadModules(app?: Express): Promise<{ installed: string[]; upgraded: string[]; failed: string[] }> {
    const expressApp = app || this.app
    const result = { installed: [] as string[], upgraded: [] as string[], failed: [] as string[] }

    if (!expressApp) {
      logger.error('Cannot reload: Express app not available')
      return result
    }

    logger.info('Reloading modules...')
    const manifests = await this.discover()

    // Skip system modules and "last" modules (web) from reload
    const reloadable = manifests.filter(m => !m.system && m.loadOrder !== 'last' && m.loadOrder !== 'first')

    for (const manifest of reloadable) {
      if (!this.modules.has(manifest.code) || this.modules.get(manifest.code)!.status === 'failed') {
        // New module or previously failed — install it
        const res = await this.installModule(manifest.code, expressApp)
        if (res.success) {
          result.installed.push(manifest.code)
        } else {
          result.failed.push(`${manifest.code}: ${res.message}`)
        }
      } else {
        // Existing module — upgrade it
        const res = await this.upgradeModule(manifest.code, expressApp)
        if (res.success) {
          result.upgraded.push(manifest.code)
        } else {
          result.failed.push(`${manifest.code}: ${res.message}`)
        }
      }
    }

    logger.info(`Reload complete: ${result.installed.length} installed, ${result.upgraded.length} upgraded, ${result.failed.length} failed`)
    return result
  }

  /**
   * Fully uninstall a module: remove seeded data, drop tables, deregister models.
   */
  async uninstallModule(code: string): Promise<{ success: boolean; message: string }> {
    const loaded = this.modules.get(code)

    // Check system module
    if (loaded?.manifest.system) {
      return { success: false, message: `Cannot uninstall system module "${code}"` }
    }

    // Check reverse dependencies — no other loaded module should depend on this one
    for (const [otherCode, otherMod] of this.modules) {
      if (otherCode === code) continue
      if (otherMod.status !== 'seeded') continue
      const deps = otherMod.manifest.dependencies || []
      if (deps.includes(code)) {
        return { success: false, message: `Cannot uninstall "${code}": module "${otherCode}" depends on it` }
      }
    }

    const moduleModels = loaded?.models || loaded?.manifest.models || []

    try {
      logger.info(`Uninstalling module: ${code}`)

      // 1. Delete seeded data records tracked in module_data
      const ModuleDataModel = ModelRegistry.get('module_data')
      if (ModuleDataModel) {
        try {
          const trackedRecords: any[] = await ModuleDataModel.findAll({
            where: { module: code },
            limit: 10000,
          })

          for (const tracked of trackedRecords) {
            // Delete the actual record from the target table
            const TargetModel = ModelRegistry.get(tracked.model)
            if (TargetModel && tracked.res_id) {
              try {
                await TargetModel.delete(tracked.res_id)
              } catch {
                // Record may already be deleted — that's fine
              }
            }
            // Delete the tracking entry
            try {
              await ModuleDataModel.delete(tracked.id)
            } catch {}
          }

          if (trackedRecords.length > 0) {
            logger.info(`  Cleaned up ${trackedRecords.length} seeded records`)
          }
        } catch (e: any) {
          logger.warn(`  Could not clean module_data for ${code}: ${e.message}`)
        }
      }

      // 2. Delete views for this module
      try {
        await db.execute(
          `DELETE FROM views WHERE id LIKE $1 OR (definition::text LIKE $2)`,
          [`${code}.%`, `%"module":"${code}"%`]
        )
        logger.info(`  Deleted views for ${code}`)
      } catch (e: any) {
        logger.warn(`  Could not delete views: ${e.message}`)
      }

      // 3. Delete menus for this module (by app code)
      try {
        // Find the app for this module
        const modRows = await db.query(`SELECT id FROM modules WHERE code = $1`, [code])
        if (modRows.rows.length > 0) {
          const modId = modRows.rows[0].id
          // Delete child menus first, then parent menus
          await db.execute(`DELETE FROM menus WHERE app_id = $1`, [modId])
          logger.info(`  Deleted menus for ${code}`)
        }
      } catch (e: any) {
        logger.warn(`  Could not delete menus: ${e.message}`)
      }

      // 4. Delete actions for this module
      try {
        await db.execute(`DELETE FROM actions WHERE module = $1`, [code])
        logger.info(`  Deleted actions for ${code}`)
      } catch (e: any) {
        logger.warn(`  Could not delete actions: ${e.message}`)
      }

      // 6. Drop tables
      if (moduleModels.length > 0) {
        await DDLManager.dropTablesForModule(moduleModels)
        logger.info(`  Dropped ${moduleModels.length} tables: ${moduleModels.join(', ')}`)
      }

      // 7. Deregister models from ModelRegistry
      for (const tableName of moduleModels) {
        ModelRegistry.deregister(tableName)
      }

      // 8. Update Module record in DB
      const ModuleModel = ModelRegistry.get('modules')
      if (ModuleModel) {
        try {
          const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
          if (existing.length > 0) {
            await ModuleModel.update(existing[0].id, {
              status: 'available',
              isActive: false,
              installDate: null,
            })
          }
        } catch {}
      }

      // 9. Remove from loaded modules map
      this.modules.delete(code)

      logger.info(`Module "${code}" uninstalled successfully`)
      return { success: true, message: `Module "${code}" uninstalled successfully. Tables dropped: ${moduleModels.join(', ') || 'none'}` }
    } catch (e: any) {
      logger.error(`Failed to uninstall module "${code}": ${e.message}`)
      return { success: false, message: e.message || String(e) }
    }
  }

  // ── Main orchestrator ──

  async loadAll(app: Express): Promise<void> {
    this.app = app
    logger.info('Starting module auto-discovery...')

    // 1. Discover all modules from filesystem
    const manifests = await this.discover()
    logger.info(`Discovered ${manifests.length} modules: ${manifests.map(m => m.code).join(', ')}`)

    // 2. Resolve dependency order
    const ordered = this.resolveDependencyOrder(manifests)

    // 3. Separate by load phase
    const firstModules = ordered.filter(m => m.loadOrder === 'first')
    const normalModules = ordered.filter(m => !m.loadOrder || m.loadOrder === 'normal')
    const lastModules = ordered.filter(m => m.loadOrder === 'last')

    // 4. Load "first" modules (base, apps) — they create DB tables
    for (const manifest of firstModules) {
      await this.loadAndInit(manifest, app)
    }

    // 5. Sync discovered modules to DB (now that Module table exists)
    if (this.options.syncToDatabase !== false) {
      await this.syncModulesToDatabase(manifests)
    }

    // 6. Filter normal modules by DB status
    const activeNormal = await this.filterByDatabaseStatus(normalModules)

    // 7. Load normal modules
    for (const manifest of activeNormal) {
      await this.loadAndInit(manifest, app)
    }

    // 8. Load "last" modules (web)
    logger.info(`Loading ${lastModules.length} "last" modules: ${lastModules.map(m => m.code).join(', ')}`)
    for (const manifest of lastModules) {
      await this.loadAndInit(manifest, app)
    }

    // 9. Summary
    const loaded = this.getLoadedModules().filter(m => m.status === 'seeded')
    const failed = this.getLoadedModules().filter(m => m.status === 'failed')
    logger.info(`Module loading complete. ${loaded.length} modules loaded${failed.length ? `, ${failed.length} failed` : ''}`)
    if (failed.length) {
      for (const f of failed) {
        logger.warn(`  Failed: ${f.manifest.code} — ${f.error}`)
      }
    }
  }

  // ── Discovery ──

  private async discover(): Promise<ModuleManifest[]> {
    const manifests: ModuleManifest[] = []

    const scanDir = (dirPath: string) => {
      if (!fs.existsSync(dirPath)) return

      const items = fs.readdirSync(dirPath)
      for (const item of items) {
        const modulePath = path.join(dirPath, item)
        if (!fs.statSync(modulePath).isDirectory()) continue
        if (item === 'node_modules' || item.startsWith('.')) continue

        try {
          const manifest = this.readManifest(modulePath, item)
          if (manifest) manifests.push(manifest)
        } catch (e: any) {
          logger.warn(`Skipping ${item}: ${e.message}`)
        }
      }
    }

    scanDir(this.options.modulesPath)
    if (this.options.addonsPath) {
      scanDir(this.options.addonsPath)
    }

    return manifests
  }

  private readManifest(modulePath: string, dirName: string): ModuleManifest | null {
    const manifestPath = path.join(modulePath, 'manifest.json')
    const packagePath = path.join(modulePath, 'package.json')

    if (fs.existsSync(manifestPath)) {
      const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))
      return {
        name: raw.name,
        code: raw.code || dirName,
        version: raw.version || '1.0.0',
        description: raw.description,
        author: raw.author,
        category: raw.category,
        system: raw.system === true,
        loadOrder: raw.loadOrder || 'normal',
        moduleClass: raw.moduleClass ?? null,
        entryPoint: raw.entryPoint || './index.ts',
        initFunction: raw.initFunction,
        dependencies: raw.dependencies || [],
        keywords: raw.keywords || [],
        app: raw.app || undefined,
        menus: raw.menus || undefined,
        menus_app: raw.menus_app || undefined,
        models: raw.models || undefined,
        data: raw.data || undefined,
        demo: raw.demo || undefined,
      }
    }

    if (fs.existsSync(packagePath)) {
      return this.generateManifestFromPackageJson(modulePath, dirName)
    }

    return null
  }

  private generateManifestFromPackageJson(modulePath: string, dirName: string): ModuleManifest {
    const pkg = JSON.parse(fs.readFileSync(path.join(modulePath, 'package.json'), 'utf-8'))
    const displayName = pkg.name?.replace(/@buildlish\/module-/, '') || dirName

    // Infer module class: crm → CrmModule, helpdesk → HelpdeskModule
    const moduleClass = dirName
      .split(/[-_]/)
      .map((s: string) => s.charAt(0).toUpperCase() + s.slice(1))
      .join('') + 'Module'

    // Infer dependencies from @buildlish/module-* deps in package.json
    const deps: string[] = []
    for (const dep of Object.keys(pkg.dependencies || {})) {
      const match = dep.match(/^@buildlish\/module-(.+)$/)
      if (match && match[1] !== 'base') {
        deps.push(match[1]!)
      }
    }

    const systemModules = ['base', 'web', 'apps']

    return {
      name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
      code: dirName,
      version: pkg.version || '1.0.0',
      description: pkg.description,
      author: pkg.author,
      system: systemModules.includes(dirName),
      loadOrder: dirName === 'base' || dirName === 'apps' ? 'first' : dirName === 'web' ? 'last' : 'normal',
      moduleClass: dirName === 'web' ? null : moduleClass,
      entryPoint: dirName === 'web' ? './src/index.ts' : './index.ts',
      initFunction: dirName === 'web' ? 'initializeWebModule' : undefined,
      dependencies: deps,
    }
  }

  // ── Dependency resolution (topological sort) ──

  private resolveDependencyOrder(manifests: ModuleManifest[]): ModuleManifest[] {
    const byCode = new Map<string, ModuleManifest>()
    for (const m of manifests) byCode.set(m.code, m)

    const inDegree = new Map<string, number>()
    const adjacency = new Map<string, string[]>()

    for (const m of manifests) {
      if (!inDegree.has(m.code)) inDegree.set(m.code, 0)
      if (!adjacency.has(m.code)) adjacency.set(m.code, [])

      for (const dep of m.dependencies || []) {
        if (!byCode.has(dep)) {
          logger.warn(`Module "${m.code}" depends on "${dep}" which was not found`)
          continue
        }
        if (!adjacency.has(dep)) adjacency.set(dep, [])
        adjacency.get(dep)!.push(m.code)
        inDegree.set(m.code, (inDegree.get(m.code) || 0) + 1)
      }
    }

    // Kahn's algorithm
    const queue: string[] = []
    for (const [code, degree] of inDegree) {
      if (degree === 0) queue.push(code)
    }

    const sorted: ModuleManifest[] = []
    while (queue.length > 0) {
      // Sort queue by loadOrder priority for deterministic ordering
      queue.sort((a, b) => {
        const orderA = byCode.get(a)?.loadOrder || 'normal'
        const orderB = byCode.get(b)?.loadOrder || 'normal'
        const priority = { first: 0, normal: 1, last: 2 }
        return (priority[orderA] || 1) - (priority[orderB] || 1)
      })

      const code = queue.shift()!
      const manifest = byCode.get(code)
      if (manifest) sorted.push(manifest)

      for (const dependent of adjacency.get(code) || []) {
        const newDegree = (inDegree.get(dependent) || 1) - 1
        inDegree.set(dependent, newDegree)
        if (newDegree === 0) queue.push(dependent)
      }
    }

    if (sorted.length < manifests.length) {
      const missing = manifests.filter(m => !sorted.find(s => s.code === m.code))
      logger.error(`Circular dependency detected involving: ${missing.map(m => m.code).join(', ')}`)
      // Include them anyway at the end to avoid silent failures
      sorted.push(...missing)
    }

    return sorted
  }

  // ── Database integration ──

  private async filterByDatabaseStatus(manifests: ModuleManifest[]): Promise<ModuleManifest[]> {
    try {
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (!ModuleModel) return manifests // Module table not registered yet

      const allRecords: any[] = await ModuleModel.findAll({ limit: 500 })
      const recordByCode = new Map<string, any>()
      for (const r of allRecords) {
        recordByCode.set(r.code, r)
      }

      return manifests.filter(m => {
        if (m.system) return true // System modules always load
        const record = recordByCode.get(m.code)
        if (!record) return false // New module, not in DB yet — don't auto-load
        if (record.status === 'disabled' || record.isActive === false) {
          logger.info(`Skipping disabled module: ${m.code}`)
          return false
        }
        return true
      })
    } catch {
      // DB not ready or table doesn't exist — load all
      return manifests
    }
  }

  private async syncModulesToDatabase(manifests: ModuleManifest[]): Promise<void> {
    try {
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (!ModuleModel) return

      // The `modules` table is multi-tenant — but this sync happens at
      // boot, before any request has set TenantContext, so every INSERT
      // would fail with a NOT NULL violation on tenant_id and any
      // newly-discovered module would silently get filtered out.
      //
      // Resolve the platform tenant from real data, no hardcoded UUIDs:
      //   1. Reuse the tenant of any module row already in the DB —
      //      this is the tenant under which the system was originally
      //      installed and is the source of truth for platform metadata.
      //   2. Fall back to the env DEFAULT_TENANT_ID (set by the operator).
      //   3. If neither is present we have nothing safe to attach —
      //      skip the sync and log a warning so the operator knows
      //      to either complete admin setup or set DEFAULT_TENANT_ID.
      const platformTenantId = await this.resolvePlatformTenantId(ModuleModel)
      if (!platformTenantId) {
        logger.warn(
          'Skipping module sync: no platform tenant found. ' +
          'Complete admin setup first, or set DEFAULT_TENANT_ID in .env.',
        )
        return
      }

      for (const m of manifests) {
        try {
          const existing: any[] = await ModuleModel.findAll({
            where: { code: m.code },
            limit: 1,
          })

          const data: Record<string, any> = {
            // Use snake_case here — the multi-tenant column on the
            // modules table is `tenant_id`, and BaseModel.create only
            // lowercases keys, it doesn't snake-case-convert them.
            tenant_id: platformTenantId,
            name: m.app?.name || m.name,
            code: m.code,
            version: m.version,
            description: m.app?.description || m.description || '',
            type: m.system ? 'system' : 'application',
            status: 'installed',
            isActive: true,
            isSystem: m.system || false,
            path: path.join(this.options.modulesPath, m.code),
            dependencies: JSON.stringify(m.dependencies || []),
            author: m.author || 'Buildlish',
            category: m.app?.category || m.category || (m.system ? 'System' : 'Business'),
            icon: m.app?.icon || null,
            color: m.app?.color || null,
            sequence: m.app?.sequence || 10,
          }

          if (existing.length > 0) {
            // Update version/path/app fields; ensure discovered modules are installed
            const updateData: any = {
              name: data.name,
              version: data.version,
              description: data.description,
              path: data.path,
              dependencies: data.dependencies,
              category: data.category,
              icon: data.icon,
              color: data.color,
              sequence: data.sequence,
              // All discovered modules on the filesystem are installed and active
              status: 'installed',
              isActive: true,
            }
            if (m.system) {
              updateData.isSystem = true
              updateData.type = 'system'
            }
            await ModuleModel.update(existing[0].id, updateData)
          } else {
            await ModuleModel.create(data)
          }
        } catch {
          // Silently skip — module record may already exist
        }
      }
    } catch {
      // Module table may not exist yet
    }
  }

  /**
   * Resolve the tenant id under which platform metadata (the `modules`
   * registry) lives. Tries real data first — an existing row in the
   * modules table — then the operator-supplied DEFAULT_TENANT_ID env
   * var. Returns undefined when neither is available.
   */
  private async resolvePlatformTenantId(ModuleModel: any): Promise<string | undefined> {
    // 1. Mirror whatever tenant existing module rows already use.
    try {
      const existing: any[] = await ModuleModel.findAll({ limit: 1 })
      const tenantId = existing[0]?.tenantId || existing[0]?.tenant_id
      if (tenantId) return tenantId
    } catch {
      // Table may be empty or query may fail — fall through.
    }

    // 2. Operator-supplied default tenant from environment.
    try {
      const { config: appConfig } = await import('../config/index.js')
      const fromEnv = appConfig.get('DEFAULT_TENANT_ID')
      if (fromEnv) return fromEnv
    } catch {
      // Config not loaded yet — fall through.
    }

    return undefined
  }

  // ── Validation ──

  private validateModule(manifest: ModuleManifest, modulePath: string): string[] {
    const errors: string[] = []

    // Declarative modules (no class, no function) don't need entry files
    if (!manifest.moduleClass && !manifest.initFunction) {
      if (!manifest.code) errors.push('Missing module code')
      if (!manifest.name) errors.push('Missing module name')
      return errors
    }

    const entryFile = path.join(modulePath, manifest.entryPoint || './index.ts')

    if (!fs.existsSync(entryFile)) {
      // Try .js fallback
      const jsFile = entryFile.replace(/\.ts$/, '.js')
      if (!fs.existsSync(jsFile)) {
        errors.push(`Entry file not found: ${manifest.entryPoint}`)
      }
    }

    if (!manifest.code) errors.push('Missing module code')
    if (!manifest.name) errors.push('Missing module name')

    return errors
  }

  // ── Import & Initialize ──

  private async importModule(manifest: ModuleManifest, modulePath: string): Promise<any> {
    const entryPoint = manifest.entryPoint || './index.ts'
    const fullPath = path.join(modulePath, entryPoint)

    const mod = await import(fullPath)

    if (manifest.moduleClass) {
      const cls = mod[manifest.moduleClass] || mod.default?.[manifest.moduleClass] || mod.default
      if (!cls) {
        throw new Error(`Module class "${manifest.moduleClass}" not found in ${entryPoint}`)
      }
      return cls
    }

    if (manifest.initFunction) {
      const fn = mod[manifest.initFunction] || mod.default?.[manifest.initFunction]
      if (typeof fn !== 'function') {
        throw new Error(`Init function "${manifest.initFunction}" not found in ${entryPoint}`)
      }
      return fn
    }

    throw new Error(`Module "${manifest.code}" has neither moduleClass nor initFunction defined`)
  }

  private async initializeModule(loaded: LoadedModule, app: Express): Promise<void> {
    const { manifest, instance } = loaded

    if (manifest.moduleClass) {
      // Class-based module: initialize → generateApis → seed
      if (typeof instance.initialize === 'function') {
        await instance.initialize()
      }
      loaded.status = 'initialized'

      if (typeof instance.generateApis === 'function') {
        await instance.generateApis(app)
      }
      loaded.status = 'apis_generated'

      if (typeof instance.seed === 'function') {
        await instance.seed()
      }
      loaded.status = 'seeded'
    } else if (manifest.initFunction) {
      // Function-based module (e.g., web): call the function with app
      await instance(app)
      loaded.status = 'seeded'
    }

    // Generic seeding from manifest (apps, menus, views)
    await this.seedFromManifest(manifest, loaded.path)
  }

  private async loadAndInit(manifest: ModuleManifest, app: Express): Promise<void> {
    if (this.modules.has(manifest.code)) return // Already loaded

    const modulePath = path.join(this.options.modulesPath, manifest.code)

    // Validate
    if (this.options.enableValidation !== false) {
      const errors = this.validateModule(manifest, modulePath)
      if (errors.length > 0) {
        const msg = errors.join('; ')
        if (manifest.system) {
          throw new Error(`System module "${manifest.code}" validation failed: ${msg}`)
        }
        logger.warn(`Skipping "${manifest.code}": ${msg}`)
        this.modules.set(manifest.code, {
          manifest, path: modulePath, instance: null,
          status: 'failed', error: msg,
        })
        return
      }
    }

    // Declarative-only module (no class, no function)
    if (!manifest.moduleClass && !manifest.initFunction) {
      const loaded: LoadedModule = {
        manifest, path: modulePath, instance: null, status: 'loaded',
      }
      this.modules.set(manifest.code, loaded)

      try {
        logger.info(`Loading module: ${manifest.code}`)
        await this.seedFromManifest(manifest, modulePath)
        loaded.status = 'seeded'
        logger.info(`Module loaded: ${manifest.code}`)
      } catch (e: any) {
        const msg = e.message || String(e)
        logger.error(`Failed to load module "${manifest.code}": ${msg}`)
        loaded.status = 'failed'
        loaded.error = msg
      }
      return
    }

    // Import & initialize
    try {
      logger.info(`Loading module: ${manifest.code}`)

      // Snapshot ModelRegistry before import to detect new models
      const modelsBefore = new Set(ModelRegistry.list())

      const instance = await this.importModule(manifest, modulePath)

      const loaded: LoadedModule = {
        manifest, path: modulePath, instance, status: 'loaded',
      }
      this.modules.set(manifest.code, loaded)

      await this.initializeModule(loaded, app)

      // Discover which models this module added
      const modelsAfter = ModelRegistry.list()
      const newModels = modelsAfter.filter(m => !modelsBefore.has(m))
      if (newModels.length > 0) {
        loaded.models = newModels
      }
      // Also use manifest.models if declared
      if (manifest.models && manifest.models.length > 0) {
        loaded.models = [...new Set([...(loaded.models || []), ...manifest.models])]
      }

      logger.info(`Module loaded: ${manifest.code}`)
    } catch (e: any) {
      const msg = e.message || String(e)
      logger.error(`Failed to load module "${manifest.code}": ${msg}`)

      this.modules.set(manifest.code, {
        manifest, path: modulePath, instance: null,
        status: 'failed', error: msg,
      })

      if (manifest.system) {
        throw new Error(`System module "${manifest.code}" failed to load: ${msg}`)
      }
    }
  }

  // ── Generic seeding from manifest ──

  private async seedFromManifest(manifest: ModuleManifest, modulePath: string): Promise<void> {
    // Validate module definitions before seeding
    if (this.options.enableValidation !== false) {
      try {
        const report = await ModuleValidationEngine.validate(
          manifest, modulePath, this.options.validationOptions || {},
        )
        ModuleValidationEngine.logReport(report)
        if (!report.valid && this.options.validationOptions?.strict) {
          throw new Error(
            `Module "${manifest.code}" failed validation with ${report.errors.length} error(s). ` +
            `First error: ${report.errors[0]?.message || 'unknown'}`,
          )
        }
      } catch (e: any) {
        if (this.options.validationOptions?.strict) throw e
        if (e.message && !e.message.includes('failed validation')) {
          logger.warn(`Validation error for "${manifest.code}": ${e.message}`)
        }
      }
    }

    // Seed menus from menus/ directory (preferred) or inline manifest (fallback)
    await this.seedMenusForModule(manifest, modulePath)

    // Seed views from views directory
    await this.seedViewsForModule(manifest, modulePath)

    // Seed server actions from actions/ directory
    await this.seedActionsForModule(manifest, modulePath)

    // Register AI context providers from manifest
    if (manifest.contextProviders?.length) {
      const { ContextProviderRegistry } = await import('../context/ContextProviderRegistry.js')
      for (const provider of manifest.contextProviders) {
        ContextProviderRegistry.registerDeclarative({
          provides: provider.provides,
          module: manifest.code,
          sections: provider.sections,
        })
      }
      logger.info(`[${manifest.code}] Registered ${manifest.contextProviders.length} context provider(s)`)
    }

    // Load data files from manifest
    await this.loadDataFiles(manifest, modulePath, 'data')

    // Load demo files only when explicitly enabled
    if (process.env.BUILDLISH_DEMO === 'true' || process.env.LOAD_DEMO_DATA === 'true') {
      await this.loadDataFiles(manifest, modulePath, 'demo')
    }
  }


  /**
   * Auto-discover menus from menus/index.ts (preferred) or fall back to inline manifest menus.
   * Menu files export `menus: MenuDefinition[]` — same shape as manifest.menus.
   */
  private async seedMenusForModule(manifest: ModuleManifest, modulePath: string): Promise<void> {
    // Try file-based menus first
    const menusIndexPath = path.join(modulePath, 'menus', 'index.ts')
    const menusIndexJsPath = path.join(modulePath, 'menus', 'index.js')

    let menusPath: string | null = null
    if (fs.existsSync(menusIndexPath)) menusPath = menusIndexPath
    else if (fs.existsSync(menusIndexJsPath)) menusPath = menusIndexJsPath

    if (menusPath) {
      try {
        const menuModule = await this.freshImport(menusPath)
        const menus: any[] =
          menuModule.menus || menuModule.allMenus ||
          menuModule.default?.menus || menuModule.default?.allMenus ||
          (Array.isArray(menuModule.default) ? menuModule.default : null)
        if (menus && Array.isArray(menus) && menus.length > 0) {
          await this.seedMenusFromDefinitions(manifest, menus)
          return
        }
      } catch (e: any) {
        logger.warn(`Failed to import menus from ${menusPath}: ${e.message}`)
      }
    }

    // Fallback: inline menus in manifest.json (backward compatibility)
    if (manifest.menus && manifest.menus.length > 0) {
      await this.seedMenusFromDefinitions(manifest, manifest.menus)
    }
  }

  private async seedMenusFromDefinitions(manifest: ModuleManifest, menus: any[]): Promise<void> {
    try {
      const MenuModel = ModelRegistry.getAllModels().get('menus')
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (!MenuModel || !menus) return

      // Resolve app_id from modules table — use menus_app override or module's own code
      const appCode = manifest.menus_app || manifest.code
      let appId: string | null = null
      if (ModuleModel) {
        try {
          const mods: any[] = await ModuleModel.findAll({ where: { code: appCode }, limit: 1 })
          appId = mods[0]?.id || null
        } catch {}
      }

      const upsertMenu = async (data: any): Promise<any> => {
        try {
          const existing: any[] = await MenuModel.findAll({ where: { code: data.code }, limit: 1 })
          if (existing.length === 0) {
            return await MenuModel.create(data)
          }
          const record = existing[0] as any
          await MenuModel.update(record.id, data)
          return { ...record, ...data, id: record.id }
        } catch {
          return null
        }
      }

      // Seed menu entries — groups (with children) and direct items (without)
      for (const menuDef of menus) {
        const isGroup = !!(menuDef.children && menuDef.children.length > 0)

        if (isGroup) {
          // ── Group with children ──
          const group = await upsertMenu({
            name: menuDef.name,
            code: menuDef.code,
            sequence: menuDef.sequence,
            level: 0,
            type: 'group',
            icon: menuDef.icon,
            is_active: true,
            app_id: appId,
            metadata: menuDef.metadata || { defaultOpen: false },
          })

          if (group) {
            const childCodes = new Set<string>()
            for (const child of menuDef.children!) {
              childCodes.add(child.code)
              await upsertMenu({
                name: child.name,
                code: child.code,
                model: child.model,
                view_id: child.view_id,
                view_type: child.view_type,
                icon: child.icon,
                sequence: child.sequence,
                parent_id: (group as any)?.id,
                app_id: appId,
                level: 1,
                type: 'menu',
                action_type: 'view',
                is_active: true,
                metadata: child.metadata,
              })
            }
            // Remove children no longer in the definition
            try {
              const existing: any[] = await MenuModel.findAll({ where: { parent_id: (group as any).id } })
              for (const row of existing) {
                if (!childCodes.has(row.code)) {
                  try { await MenuModel.delete(row.id) } catch {}
                }
              }
            } catch {}
          }
        } else {
          // ── Direct menu item (no children) ──
          await upsertMenu({
            name: menuDef.name,
            code: menuDef.code,
            model: menuDef.model,
            view_id: menuDef.view_id,
            view_type: menuDef.view_type,
            icon: menuDef.icon,
            sequence: menuDef.sequence,
            level: 0,
            type: 'menu',
            action_type: menuDef.model ? 'view' : undefined,
            is_active: true,
            app_id: appId,
            metadata: menuDef.metadata,
          })
        }
      }

    } catch {
      // Silently skip if Menu model not ready
    }
  }

  private async seedViewsForModule(manifest: ModuleManifest, modulePath: string): Promise<void> {
    try {
      const ViewModel = ModelRegistry.getAllModels().get('views')
      if (!ViewModel) return

      // Check if views directory exists
      const viewsIndexPath = path.join(modulePath, 'views', 'index.ts')
      const viewsIndexJsPath = path.join(modulePath, 'views', 'index.js')

      let viewsPath: string | null = null
      if (fs.existsSync(viewsIndexPath)) viewsPath = viewsIndexPath
      else if (fs.existsSync(viewsIndexJsPath)) viewsPath = viewsIndexJsPath

      if (!viewsPath) return

      const viewModule = await this.freshImport(viewsPath)
      const vm = viewModule.default || viewModule

      // Try standardized export name first, then module-specific name
      const allViews: any[] =
        viewModule.allViews || vm.allViews ||
        viewModule[`all${manifest.name.replace(/\s/g, '')}Views`] || vm[`all${manifest.name.replace(/\s/g, '')}Views`] ||
        viewModule[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] || vm[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] ||
        (Array.isArray(viewModule.default) ? viewModule.default : null)

      if (!allViews || !Array.isArray(allViews)) return

      let seeded = 0
      for (const viewData of allViews) {
        try {
          // Detect extension views: if inherit_id is set, mark as extension
          if (viewData.inherit_id) {
            viewData.mode = 'extension'
            if (!viewData.operations && viewData.definition?.operations) {
              viewData.operations = viewData.definition.operations
            }
          }

          const existing: any[] = await ViewModel.findAll({ where: { id: viewData.id }, limit: 1 })
          if (existing.length > 0) {
            await ViewModel.update(viewData.id, viewData)
          } else {
            await ViewModel.create(viewData)
          }
          seeded++
        } catch (e: any) {
          logger.error(`Failed to seed view "${viewData.id}": ${e.message || e}`)
        }
      }

      if (seeded > 0) {
        logger.info(`Seeded ${seeded}/${allViews.length} views for ${manifest.code}`)
      }
    } catch (e: any) {
      // Views directory doesn't exist or import failed — log if unexpected
      if (e?.code !== 'MODULE_NOT_FOUND') {
        logger.warn(`Views seeding failed for ${manifest.code}: ${e.message || e}`)
      }
    }
  }

  /**
   * Auto-discover and seed server actions from actions/index.ts (or .js).
   * Action files export `actions: ActionDefinition[]` — each record is upserted
   * into the `actions` table by its unique `code`.
   */
  private async seedActionsForModule(manifest: ModuleManifest, modulePath: string): Promise<void> {
    try {
      const ActionModel = ModelRegistry.getAllModels().get('actions')
      if (!ActionModel) return

      const actionsIndexPath = path.join(modulePath, 'actions', 'index.ts')
      const actionsIndexJsPath = path.join(modulePath, 'actions', 'index.js')

      let actionsPath: string | null = null
      if (fs.existsSync(actionsIndexPath)) actionsPath = actionsIndexPath
      else if (fs.existsSync(actionsIndexJsPath)) actionsPath = actionsIndexJsPath

      if (!actionsPath) return

      const actionModule = await this.freshImport(actionsPath)
      const allActions: any[] =
        actionModule.actions ||
        actionModule.allActions ||
        actionModule.default?.actions ||
        actionModule.default?.allActions ||
        (Array.isArray(actionModule.default) ? actionModule.default : null)

      if (!allActions || !Array.isArray(allActions) || allActions.length === 0) return

      let seeded = 0
      for (const actionData of allActions) {
        try {
          const existing: any[] = await ActionModel.findAll({ where: { code: actionData.code }, limit: 1 })
          if (existing.length > 0) {
            await ActionModel.update(existing[0].id, actionData)
          } else {
            await ActionModel.create(actionData)
          }
          seeded++
        } catch (e: any) {
          logger.error(`Failed to seed action "${actionData.code}": ${e.message || e}`)
        }
      }

      if (seeded > 0) {
        logger.info(`Seeded ${seeded}/${allActions.length} actions for ${manifest.code}`)
      }
    } catch (e: any) {
      // Actions directory doesn't exist — skip silently, but log actual errors
      if (e?.code !== 'MODULE_NOT_FOUND' && e?.code !== 'ERR_MODULE_NOT_FOUND') {
        logger.warn(`Failed to seed actions for ${manifest.code}: ${e.message || e}`)
      }
    }
  }

  // ── Data file loading (Odoo-style) ──

  /**
   * Load data/demo files declared in manifest.
   * Follows Odoo's ir.model.data logic:
   *   - No entry in module_data → create record + tracking entry
   *   - Entry exists, record exists, noupdate=false → update record
   *   - Entry exists, record deleted → skip (respect user deletion)
   *   - Entry exists, noupdate=true → skip
   */
  private async loadDataFiles(
    manifest: ModuleManifest,
    modulePath: string,
    fileType: 'data' | 'demo',
  ): Promise<void> {
    const files = fileType === 'data' ? manifest.data : manifest.demo
    if (!files || files.length === 0) return

    const ModuleDataModel = ModelRegistry.getAllModels().get('module_data')
    if (!ModuleDataModel) return

    for (const filePath of files) {
      try {
        const fullPath = path.join(modulePath, filePath)
        if (!fs.existsSync(fullPath)) {
          logger.warn(`Data file not found: ${filePath} in ${manifest.code}`)
          continue
        }

        const fileModule = await this.freshImport(fullPath)
        const dataFile: DataFile = fileModule.default || fileModule.data
        if (!dataFile || !dataFile.model || !dataFile.records) {
          logger.warn(`Invalid data file format: ${filePath}`)
          continue
        }

        const TargetModel = ModelRegistry.getAllModels().get(dataFile.model)
        if (!TargetModel) {
          logger.warn(`Model "${dataFile.model}" not found for data file: ${filePath}`)
          continue
        }

        const fileNoupdate = dataFile.noupdate || false
        let created = 0, updated = 0, skipped = 0

        for (const record of dataFile.records) {
          const { xmlid, ...values } = record
          const fullXmlid = `${manifest.code}.${xmlid}`

          try {
            // Check if we already track this xmlid
            const existing: any[] = await ModuleDataModel.findAll({
              where: { name: fullXmlid },
              limit: 1,
            })

            if (existing.length === 0) {
              // ── New record — create it or link existing ──
              const resolvedValues = await this.resolveRefs(values)
              let newRecord: any = null

              try {
                newRecord = await TargetModel.create(resolvedValues)
              } catch (createErr: any) {
                // Record may already exist from old hardcoded seeds — try to find it
                if (createErr.message?.includes('unique constraint') || createErr.code === '23505') {
                  const lookupKey = resolvedValues.code || resolvedValues.slug || resolvedValues.name
                  const lookupField = resolvedValues.code ? 'code' : resolvedValues.slug ? 'slug' : 'name'
                  if (lookupKey) {
                    const found: any[] = await TargetModel.findAll({
                      where: { [lookupField]: lookupKey },
                      limit: 1,
                    })
                    newRecord = found[0] || null
                  }
                }
                if (!newRecord) throw createErr
              }

              await ModuleDataModel.create({
                module: manifest.code,
                model: dataFile.model,
                name: fullXmlid,
                res_id: newRecord.id,
                noupdate: fileNoupdate,
                data_type: fileType,
              })
              created++
            } else {
              const tracking = existing[0] as any

              if (tracking.noupdate) {
                skipped++
                continue
              }

              // Check if the actual record still exists
              try {
                const targetRecord = await TargetModel.findById(tracking.res_id)
                if (!targetRecord) {
                  // Record was deleted by user → skip
                  skipped++
                  continue
                }
                // Record exists, noupdate=false → update
                const resolvedValues = await this.resolveRefs(values)
                await TargetModel.update(tracking.res_id, resolvedValues)
                updated++
              } catch {
                skipped++
              }
            }
          } catch (e: any) {
            logger.error(`Failed to process record "${fullXmlid}": ${e.message}`)
          }
        }

        if (created + updated > 0) {
          logger.info(`  ${filePath}: ${created} created, ${updated} updated, ${skipped} skipped`)
        }
      } catch (e: any) {
        logger.error(`Failed to load data file "${filePath}" for ${manifest.code}: ${e.message}`)
      }
    }
  }

  /**
   * Resolve an xmlid like 'crm.stage_new' to its actual database UUID.
   */
  static async resolveRef(xmlid: string): Promise<string | null> {
    const ModuleDataModel = ModelRegistry.getAllModels().get('module_data')
    if (!ModuleDataModel) return null

    try {
      const entries: any[] = await ModuleDataModel.findAll({
        where: { name: xmlid },
        limit: 1,
      })
      return entries.length > 0 ? (entries[0] as any).res_id : null
    } catch {
      return null
    }
  }

  /**
   * Resolve 'ref:module.xmlid' string values in record fields to actual UUIDs.
   */
  private async resolveRefs(values: Record<string, any>): Promise<Record<string, any>> {
    const resolved = { ...values }
    for (const [key, val] of Object.entries(resolved)) {
      if (typeof val === 'string' && val.startsWith('ref:')) {
        const xmlid = val.slice(4)
        const id = await ModuleLoader.resolveRef(xmlid)
        if (id) {
          resolved[key] = id
        } else {
          logger.warn(`Could not resolve reference: ${xmlid}`)
        }
      }
    }
    return resolved
  }
}
