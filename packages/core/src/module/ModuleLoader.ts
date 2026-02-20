import type { Express } from 'express'
import { Logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile } from './types'
import fs from 'fs'
import path from 'path'

export type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile, DataRecord } from './types'

const logger = new Logger()

export class ModuleLoader {
  private static instance: ModuleLoader
  private modules = new Map<string, LoadedModule>()
  private options: ModuleLoaderOptions

  private constructor(options: ModuleLoaderOptions) {
    this.options = options
  }

  static getInstance(options?: ModuleLoaderOptions): ModuleLoader {
    if (!this.instance && options) {
      this.instance = new ModuleLoader(options)
    }
    return this.instance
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

  // ── Main orchestrator ──

  async loadAll(app: Express): Promise<void> {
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
    const displayName = pkg.name?.replace(/@tedred\/module-/, '') || dirName

    // Infer module class: crm → CrmModule, helpdesk → HelpdeskModule
    const moduleClass = dirName
      .split(/[-_]/)
      .map((s: string) => s.charAt(0).toUpperCase() + s.slice(1))
      .join('') + 'Module'

    // Infer dependencies from @tedred/module-* deps in package.json
    const deps: string[] = []
    for (const dep of Object.keys(pkg.dependencies || {})) {
      const match = dep.match(/^@tedred\/module-(.+)$/)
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
        if (!record) return true // New module, not in DB yet — load it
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

      for (const m of manifests) {
        try {
          const existing: any[] = await ModuleModel.findAll({
            where: { code: m.code },
            limit: 1,
          })

          const data = {
            name: m.name,
            code: m.code,
            version: m.version,
            description: m.description || '',
            type: m.system ? 'system' : 'application',
            status: 'installed',
            isActive: true,
            isSystem: m.system,
            path: path.join(this.options.modulesPath, m.code),
            dependencies: JSON.stringify(m.dependencies || []),
            author: m.author || 'Tedred ERP',
            category: m.category || (m.system ? 'System' : 'Business'),
          }

          if (existing.length > 0) {
            // Update version/path but preserve status/isActive
            await ModuleModel.update(existing[0].id, {
              name: data.name,
              version: data.version,
              description: data.description,
              path: data.path,
              dependencies: data.dependencies,
            })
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
      const cls = mod[manifest.moduleClass] || mod.default
      if (!cls) {
        throw new Error(`Module class "${manifest.moduleClass}" not found in ${entryPoint}`)
      }
      return cls
    }

    if (manifest.initFunction) {
      const fn = mod[manifest.initFunction]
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
      const instance = await this.importModule(manifest, modulePath)

      const loaded: LoadedModule = {
        manifest, path: modulePath, instance, status: 'loaded',
      }
      this.modules.set(manifest.code, loaded)

      await this.initializeModule(loaded, app)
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
    // Seed app from manifest
    if (manifest.app) {
      await this.seedAppFromManifest(manifest)
    }

    // Seed menus from manifest
    if (manifest.menus && manifest.menus.length > 0) {
      await this.seedMenusFromManifest(manifest)
    }

    // Seed views from views directory
    await this.seedViewsForModule(manifest, modulePath)

    // Load data files from manifest
    await this.loadDataFiles(manifest, modulePath, 'data')

    // Load demo files only when explicitly enabled
    if (process.env.TEDRED_DEMO === 'true' || process.env.LOAD_DEMO_DATA === 'true') {
      await this.loadDataFiles(manifest, modulePath, 'demo')
    }
  }

  private async seedAppFromManifest(manifest: ModuleManifest): Promise<void> {
    try {
      const AppModel = ModelRegistry.getAllModels().get('apps')
      if (!AppModel || !manifest.app) return

      const appData = {
        name: manifest.app.name || manifest.name,
        code: manifest.code,
        icon: manifest.app.icon,
        color: manifest.app.color,
        module: manifest.code,
        sequence: manifest.app.sequence,
        status: 'active',
        category: manifest.app.category,
        description: manifest.app.description,
      }

      const existing: any[] = await AppModel.findAll({ where: { code: appData.code }, limit: 1 })
      if (existing.length === 0) {
        await AppModel.create(appData)
      } else {
        await AppModel.update(existing[0].id, appData)
      }
    } catch {
      // Silently skip if App model not ready
    }
  }

  private async seedMenusFromManifest(manifest: ModuleManifest): Promise<void> {
    try {
      const MenuModel = ModelRegistry.getAllModels().get('menus')
      const AppModel = ModelRegistry.getAllModels().get('apps')
      if (!MenuModel || !manifest.menus) return

      // Resolve app_id — use menus_app override or module's own code
      const appCode = manifest.menus_app || manifest.code
      let appId: string | null = null
      if (AppModel) {
        try {
          const apps: any[] = await AppModel.findAll({ where: { code: appCode }, limit: 1 })
          appId = apps[0]?.id || null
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
      for (const menuDef of manifest.menus) {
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
            for (const child of menuDef.children!) {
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
              })
            }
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

      const viewModule = await import(viewsPath)

      // Try standardized export name first, then module-specific name
      const allViews: any[] =
        viewModule.allViews ||
        viewModule[`all${manifest.name.replace(/\s/g, '')}Views`] ||
        viewModule[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] ||
        null

      if (!allViews || !Array.isArray(allViews)) return

      let seeded = 0
      for (const viewData of allViews) {
        try {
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
    } catch {
      // Views directory doesn't exist or import failed — skip silently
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

        const fileModule = await import(fullPath)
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
