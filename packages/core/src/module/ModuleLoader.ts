import type { Express } from 'express'
import { Logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import { DDLManager } from '../model/base/DDLManager'
import { db } from '../database/connection'
import type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile, MenuDefinition } from './types'
import { ModuleValidationEngine, ManifestValidator } from './validation'
import { ModuleBackup, type BackupResult } from './ModuleBackup'
import { ModuleMigrationRunner } from './ModuleMigrationRunner'
import { VersionService } from '../version/VersionService'
import fs from 'fs'
import path from 'path'
// Cache-bust helper uses CJS require.cache; provision a `require`
// scoped to this ESM file via createRequire so the rest of the
// existing logic keeps working unchanged.
import { createRequire as __createRequire } from 'module'
const require = __createRequire(import.meta.url)

export type { ModuleManifest, LoadedModule, ModuleLoaderOptions, DataFile, DataRecord, MenuDefinition } from './types'

const logger = new Logger()

/**
 * Canonicalise a module code before every lookup. The manifest field
 * `code: "@name"` is a discovery-time signal that means "opt this
 * sub-module out of parent-code namespacing" — `readManifest()` strips
 * the leading `@` and stores the bare name (`accounting`) in memory,
 * in the DB `modules` row, and in the loaded-modules map. Any lifecycle
 * method (install/upgrade/uninstall) that receives the raw form
 * (`@accounting`) — from the UI, the CLI, or a developer script —
 * must strip it too or the literal lookup misses and the caller sees
 * "not found on filesystem" / "not loaded".
 *
 * Idempotent: passing an already-stripped code returns it unchanged.
 */
function normalizeModuleCode(code: string): string {
  return typeof code === 'string' && code.startsWith('@') ? code.slice(1) : code
}

export class ModuleLoader {
  private static instance: ModuleLoader
  private modules = new Map<string, LoadedModule>()
  private options: ModuleLoaderOptions
  private app: Express | null = null
  /** During loadAll, per-module validation is deferred until every module has registered its models. */
  private deferValidation = false
  private deferredValidationQueue: Array<{ manifest: ModuleManifest; modulePath: string }> = []
  /** Tables declared by EVERY discovered module (loaded or not) — set during loadAll. */
  private knownTables = new Set<string>()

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

  /** Absolute filesystem path the loader scans for `{code}/manifest.json`. */
  getModulesPath(): string {
    return this.options.modulesPath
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
    // Cache-busting query string for ESM import(). Path is computed at
    // runtime — the /* @vite-ignore */ comment silences Vite's
    // analyzer (this is server-only code, Vite shouldn't even see it).
    return import(/* @vite-ignore */ `${absPath}?t=${Date.now()}`)
  }

  // ── Install / Upgrade / Reload ──

  /**
   * Install a single module by code. Discovers it from filesystem,
   * runs the full lifecycle, and syncs to DB.
   *
   * Dependencies that aren't installed yet are cascade-installed first.
   * The cascade respects topological order so the deepest leaves install
   * before their parents. Pass `cascade: false` to require deps already
   * be installed (the old strict behavior).
   */
  async installModule(
    code: string,
    app?: Express,
    opts: { cascade?: boolean; _seen?: Set<string>; _cascaded?: string[] } = {},
  ): Promise<{ success: boolean; message: string; installed?: string[] }> {
    const expressApp = app || this.app
    if (!expressApp) {
      return { success: false, message: 'Express app not available. Server must be started first.' }
    }
    // Accept the raw manifest form (`@accounting`) as well as the
    // normalised form (`accounting`) that lives in the DB and the
    // in-memory registry. `readManifest` strips the leading `@` at
    // discovery to opt the child out of parent-code namespacing, so
    // every other lookup uses the stripped form. Without this
    // defensive normalisation, upgrading via the raw code emits
    // "Module '@accounting' not found on filesystem".
    code = normalizeModuleCode(code)

    // Install is idempotent — re-running on an already-installed module
    // re-runs seedFromManifest (menus/views/actions are all upserts).
    // This is intentional: it's the recovery path for modules whose seed
    // partially failed on a prior install, and it lets `pnpm install`
    // pull in new menu definitions from a manifest update without
    // forcing the user through the Upgrade flow.
    const ModuleModel = ModelRegistry.getAllModels().get('modules')

    // Discover from filesystem
    const manifests = await this.discover()
    const manifest = manifests.find(m => m.code === code)
    if (!manifest) {
      return { success: false, message: `Module "${code}" not found on filesystem` }
    }

    // Cycle-guard the recursive cascade. We never expect cycles in
    // practice (dependency resolution catches them at discovery), but
    // a `_seen` set keeps install-time recursion bounded even on a
    // malformed graph.
    const cascade = opts.cascade !== false
    const seen = opts._seen ?? new Set<string>()
    seen.add(code)
    const cascaded = opts._cascaded ?? []
    const manifestsByCode = new Map<string, ModuleManifest>()
    for (const m of manifests) manifestsByCode.set(m.code, m)

    // Cascade-install missing dependencies first. Walks the graph in
    // depth-first order so a → b → c installs c, then b, then a.
    // "Already installed" is a DB property — installModule rejects deps
    // that are already at status='installed', so the cascade must check
    // the same source of truth, not the in-memory loader status.
    const depAlreadyInstalled = async (dep: string): Promise<boolean> => {
      if (!ModuleModel) return false
      try {
        const rows: any[] = await ModuleModel.findAll({ where: { code: dep }, limit: 1 })
        return rows.length > 0 && rows[0].status === 'installed'
      } catch {
        return false
      }
    }
    for (const dep of manifest.dependencies || []) {
      if (await depAlreadyInstalled(dep)) continue
      if (!cascade) {
        return { success: false, message: `Dependency "${dep}" is not installed. Run with cascade or install it first.` }
      }
      if (seen.has(dep)) {
        return { success: false, message: `Circular dependency detected: ${[...seen].join(' → ')} → ${dep}` }
      }
      if (!manifestsByCode.has(dep)) {
        return { success: false, message: `Dependency "${dep}" is not found on filesystem — required by "${code}"` }
      }
      const depResult = await this.installModule(dep, expressApp, { cascade: true, _seen: seen, _cascaded: cascaded })
      if (!depResult.success) {
        return { success: false, message: `Failed to install dependency "${dep}": ${depResult.message}` }
      }
      cascaded.push(dep)
    }

    try {
      // Sync the module row to the DB FIRST — seedFromManifest looks
      // up the module's id to stamp `app_id` on every menu/view/action
      // row. If sync runs after seeding, that lookup returns null and
      // every seeded row lands with `app_id=NULL`, which the sidebar
      // then filters out — the menus vanish. Order matters.
      await this.syncModulesToDatabase([manifest])

      const existingLoaded = this.modules.get(code)
      if (existingLoaded && existingLoaded.status !== 'failed') {
        // Module is already in memory from the boot pass — initialize() and
        // generateApis() already ran. Only menus/views/actions seeding was
        // skipped (bootOnly). Run just the seed step now.
        await this.seedFromManifest(manifest, existingLoaded.path)
        existingLoaded.status = 'seeded'
      } else {
        await this.loadAndInit(manifest, expressApp)
      }

      // Run pending migrations before declaring the install successful.
      // A migration failure aborts the install — the row stays in
      // `available` and the admin sees the error.
      const modulePath = this.resolveModulePath(code) || manifest.path
      if (modulePath) {
        const migrationResult = await ModuleMigrationRunner.run(code, modulePath, manifest.version)
        if (migrationResult.failed.length > 0) {
          const failed = migrationResult.failed.map(f => `${f.name}: ${f.error}`).join('; ')
          return {
            success: false,
            message: `Migrations failed for "${code}": ${failed}`,
          }
        }
        if (migrationResult.applied.length > 0) {
          logger.info(`  ${code}: applied ${migrationResult.applied.length} migration(s)`)
        }
      }

      const loaded = this.modules.get(code)
      // Modules that never expose seed data still need their DB row
      // flipped to `installed` — otherwise they stay at the
      // `'available'` default and the launcher filter excludes them.
      // Earlier gate (`status === 'seeded'`) was wrong: it implicitly
      // required a data/ folder, which most modules don't ship. We
      // now flip the status on ANY successfully-loaded module —
      // `loaded` non-null is enough proof initialize() completed.
      if (loaded) {
        // Mark as installed + active in DB. `installedTables` is captured
        // at this moment so a future uninstall can tear down even if the
        // manifest changes or the code is removed from disk later.
        const ModuleModel = ModelRegistry.getAllModels().get('modules')
        if (ModuleModel) {
          try {
            const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
            if (existing.length > 0) {
              await ModuleModel.update(existing[0].id, {
                status: 'installed',
                isActive: true,
                installDate: new Date(),
                installedTables: JSON.stringify(loaded.models || manifest.models || []),
              })
            }
          } catch {}
        }

        // Append to the universal version log. This is the canonical
        // record of "we installed v2.0.0 of marketing at 17:23 on 2026-05-29
        // and it owns these 8 tables." History reads come from this row
        // rather than re-deriving from migrations + module row state.
        await VersionService.record({
          resourceType: 'module',
          resourceId: code,
          action: 'installed',
          semver: manifest.version,
          summary: `Installed v${manifest.version}`,
          snapshot: {
            version: manifest.version,
            application: manifest.application === true,
            system: manifest.system === true,
            dependencies: manifest.dependencies || [],
            extends: manifest.extends || [],
            models: loaded.models || manifest.models || [],
          },
          metadata: {
            cascadedDeps: cascaded,
            migrationsApplied: modulePath ? undefined : null,
          },
        })

        logger.info(`Module "${code}" installed successfully`)
        const cascadeNote = cascaded.length > 0
          ? ` (also installed: ${cascaded.join(', ')})`
          : ''
        return {
          success: true,
          message: `Module "${code}" installed and loaded successfully${cascadeNote}`,
          installed: [...cascaded, code],
        }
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
    // See normalizeModuleCode() — same reason as installModule.
    code = normalizeModuleCode(code)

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

    // Capture the prior version state BEFORE we overwrite it — needed
    // so the version log can record an accurate from→to transition.
    const priorManifest = loaded.manifest
    const priorVersion = priorManifest.version
    const priorModels = loaded.models || priorManifest.models || []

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

      // Run any new migrations for this version. Already-applied ones
      // are skipped via `module_migrations` checksums — a migration
      // failure here aborts the upgrade.
      const migrationResult = await ModuleMigrationRunner.run(code, modulePath, freshManifest.version)
      if (migrationResult.failed.length > 0) {
        const failed = migrationResult.failed.map(f => `${f.name}: ${f.error}`).join('; ')
        return { success: false, message: `Migrations failed for "${code}": ${failed}` }
      }
      if (migrationResult.applied.length > 0) {
        logger.info(`  ${code}: applied ${migrationResult.applied.length} migration(s) during upgrade`)
      }
      // Update DB record FIRST so seedFromManifest's appId lookup
      // resolves — otherwise fresh menu/view/action rows land with
      // app_id=NULL and the sidebar filters them out. Same reason as
      // installModule (see normalizeModuleCode comment). On upgrade
      // the row already exists so sync is a metadata refresh, but the
      // order still matters when the manifest.code was renamed in
      // this version — the old row's id then differs from what the
      // seed loop needs.
      await this.syncModulesToDatabase([freshManifest])

      // Re-seed app, menus, views, data
      await this.seedFromManifest(freshManifest, modulePath)
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (ModuleModel) {
        const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
        if (existing.length > 0) {
          await ModuleModel.update(existing[0].id, { updateDate: new Date() })
        }
      }

      // Record the upgrade in the version log. Captures the full
      // before/after snapshot so a rollback can return to the prior
      // state. `summary` follows the standard "old → new" format.
      const newModels = loaded.models || freshManifest.models || []
      await VersionService.record({
        resourceType: 'module',
        resourceId: code,
        action: 'upgraded',
        semver: freshManifest.version,
        summary: `Upgraded ${priorVersion} → ${freshManifest.version}`,
        snapshot: {
          version: freshManifest.version,
          application: freshManifest.application === true,
          system: freshManifest.system === true,
          dependencies: freshManifest.dependencies || [],
          extends: freshManifest.extends || [],
          models: newModels,
        },
        metadata: {
          priorVersion,
          priorModels,
          migrationsApplied: migrationResult.applied,
          tablesAdded: newModels.filter(t => !priorModels.includes(t)),
          tablesRemoved: priorModels.filter(t => !newModels.includes(t)),
        },
      })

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
    // Prefer the stored path on the loaded module — handles sub-modules whose
    // namespaced code (e.g. `operations.products`) does not map directly under
    // `modulesPath/{code}`.
    const loaded = this.modules.get(code)
    if (loaded?.path && fs.existsSync(loaded.path)) return loaded.path

    const primary = path.join(this.options.modulesPath, code)
    if (fs.existsSync(primary)) return primary

    if (this.options.addonsPath) {
      const addon = path.join(this.options.addonsPath, code)
      if (fs.existsSync(addon)) return addon
    }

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
   * Fully uninstall a module: back up data, remove seeded data, drop tables,
   * deregister models. By default a JSONL backup of every table is written
   * to `{backupPath}/{code}-{ISO_timestamp}/` before any DROP runs, so an
   * accidental uninstall is always recoverable via `restoreModule()`.
   * Pass `{ backup: false }` to skip the dump (testing / known-empty modules).
   */
  async uninstallModule(
    code: string,
    opts: { backup?: boolean } = {},
  ): Promise<{ success: boolean; message: string; backup?: BackupResult }> {
    // See normalizeModuleCode() — same reason as installModule.
    code = normalizeModuleCode(code)
    const loaded = this.modules.get(code)

    // Check system module — load from DB if not in-memory (handles
    // "uninstall a missing module" where the manifest is gone but the
    // DB row still flags it as system).
    if (loaded?.manifest.system) {
      return { success: false, message: `Cannot uninstall system module "${code}"` }
    }
    const ModuleModelEarly = ModelRegistry.get('modules')
    let dbRecord: any = null
    if (ModuleModelEarly) {
      try {
        const rows: any[] = await ModuleModelEarly.findAll({ where: { code }, limit: 1 })
        dbRecord = rows[0] || null
      } catch {}
    }
    if (dbRecord?.isSystem) {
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

    // Resolve the module's owned tables. Priority:
    //   1. Runtime registration (most accurate — reflects what was actually loaded)
    //   2. In-memory manifest (the loader ran during this process)
    //   3. DB-persisted `installedTables` (set at last sync — survives code deletion)
    // The DB fallback is what makes "uninstall a missing module" work after
    // the code has been wiped from disk.
    const moduleModels: string[] =
      loaded?.models?.length
        ? loaded.models
        : loaded?.manifest.models?.length
          ? loaded.manifest.models
          : Array.isArray(dbRecord?.installedTables)
            ? dbRecord.installedTables
            : []
    let backup: BackupResult | undefined

    try {
      logger.info(`Uninstalling module: ${code}`)

      // 0. Back up table data BEFORE any destructive operation so the
      //    uninstall is always recoverable. A backup failure is fatal —
      //    we'd rather block the uninstall than silently lose data.
      const shouldBackup = opts.backup !== false && moduleModels.length > 0
      if (shouldBackup) {
        const backupRoot = this.getBackupPath()
        try {
          backup = await ModuleBackup.backupModule(code, moduleModels, backupRoot, {
            moduleVersion: loaded?.manifest.version,
            reason: 'uninstall',
          })
          logger.info(`  Backup written to ${backup.backupDir}`)
        } catch (e: any) {
          logger.error(`  Backup failed for ${code}: ${e.message} — aborting uninstall`)
          return {
            success: false,
            message: `Aborted: backup failed (${e.message}). Pass { backup: false } to force.`,
          }
        }
      }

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

      // 8. Update Module record in DB. For a missing-on-disk uninstall
      //    we delete the row outright — the manifest is gone so there's
      //    no "available" state to fall back to. For a normal uninstall
      //    we keep the row at status='available' so the admin can
      //    re-install later from the same row.
      const ModuleModel = ModelRegistry.get('modules')
      if (ModuleModel) {
        try {
          const existing: any[] = await ModuleModel.findAll({ where: { code }, limit: 1 })
          if (existing.length > 0) {
            const wasMissing = existing[0].status === 'missing'
            if (wasMissing) {
              await ModuleModel.delete(existing[0].id)
            } else {
              await ModuleModel.update(existing[0].id, {
                status: 'available',
                isActive: false,
                application: false,
                installedTables: JSON.stringify([]),
                extends: JSON.stringify([]),
                installDate: null,
              })
            }
          }
        } catch {}
      }

      // 9. Remove from loaded modules map
      this.modules.delete(code)

      // 10. Append to the version log. Snapshot is empty (the module is
      //     gone) but `metadata.priorSnapshot` carries the state we just
      //     destroyed, so a future Restore action can rebuild from the
      //     backup + this snapshot. Also tracks the backup directory so
      //     the UI can offer a one-click restore from the history view.
      await VersionService.record({
        resourceType: 'module',
        resourceId: code,
        action: 'uninstalled',
        semver: loaded?.manifest.version,
        summary: `Uninstalled v${loaded?.manifest.version || dbRecord?.version || '?'}`,
        snapshot: null,
        metadata: {
          tablesDropped: moduleModels,
          backupPath: backup?.backupDir,
          backupTables: backup?.manifest.tables.map(t => ({ table: t.table, rowCount: t.rowCount })),
          priorSnapshot: {
            version: loaded?.manifest.version || dbRecord?.version,
            models: moduleModels,
            application: loaded?.manifest.application === true,
            dependencies: loaded?.manifest.dependencies || [],
            extends: loaded?.manifest.extends || [],
          },
        },
      })

      logger.info(`Module "${code}" uninstalled successfully`)
      const backupSuffix = backup
        ? ` Backup: ${backup.backupDir} (${backup.manifest.tables.length} table(s), ${backup.manifest.tables.reduce((s, t) => s + t.rowCount, 0)} rows).`
        : ' No backup taken.'
      return {
        success: true,
        message: `Module "${code}" uninstalled successfully. Tables dropped: ${moduleModels.join(', ') || 'none'}.${backupSuffix}`,
        backup,
      }
    } catch (e: any) {
      logger.error(`Failed to uninstall module "${code}": ${e.message}`)
      return { success: false, message: e.message || String(e) }
    }
  }

  /**
   * Restore a previously-backed-up module. Re-creates tables from the
   * captured DDL when `createTables` is true (use this if the tables
   * have been dropped — the normal case after uninstall). Otherwise
   * the caller must run the module's `initialize()` first so the
   * model files own the schema.
   */
  async restoreModule(
    backupDir: string,
    opts: { createTables?: boolean } = { createTables: true },
  ): Promise<{ success: boolean; message: string; rowsInserted: number }> {
    try {
      const result = await ModuleBackup.restoreBackup(backupDir, opts)
      return {
        success: true,
        message: `Restored ${result.restored.length} table(s), ${result.rowsInserted} rows from ${backupDir}`,
        rowsInserted: result.rowsInserted,
      }
    } catch (e: any) {
      return { success: false, message: e.message || String(e), rowsInserted: 0 }
    }
  }

  /** List backups for a module (or all modules when code is omitted). */
  listBackups(code?: string) {
    return ModuleBackup.listBackups(this.getBackupPath(), code)
  }

  /** Resolve the backup directory — option, or default `{cwd}/backups/uninstall`. */
  getBackupPath(): string {
    return this.options.backupPath || path.join(process.cwd(), 'backups', 'uninstall')
  }

  // ── Main orchestrator ──

  async loadAll(app: Express): Promise<void> {
    this.app = app
    logger.info('Starting module auto-discovery...')

    // Defer per-module validation so cross-module model references can
    // resolve. We drain the queue once every module has registered.
    this.deferValidation = true

    // 1. Discover all modules from filesystem
    const manifests = await this.discover()
    logger.info(`Discovered ${manifests.length} modules: ${manifests.map(m => m.code).join(', ')}`)

    // Record every declared table up front (across ALL discovered
    // modules, even those not loaded in this environment) so the view
    // validator won't mis-flag cross-module relations as typos.
    this.knownTables = new Set<string>()
    for (const m of manifests) for (const t of m.models || []) this.knownTables.add(t)

    // 2. Resolve dependency order
    const ordered = this.resolveDependencyOrder(manifests)

    // 3. Separate by load phase
    const firstModules = ordered.filter(m => m.loadOrder === 'first')
    const normalModules = ordered.filter(m => !m.loadOrder || m.loadOrder === 'normal')
    const lastModules = ordered.filter(m => m.loadOrder === 'last')

    // The whole boot path is `bootOnly`: registers models, mounts
    // routes, but skips menu/view/action re-seeding for application
    // modules so a server restart doesn't clobber DB rows the user
    // (or a previous install) wrote. System modules still seed —
    // their menus are infrastructure (the Apps tile lives in one).
    // Re-seeding for application modules happens through the
    // explicit install/upgrade/reload paths in this loader, not on
    // the boot loop.

    // 4. Load "first" modules (base, apps) — they create DB tables
    for (const manifest of firstModules) {
      await this.loadAndInit(manifest, app, { bootOnly: true })
    }

    // 5. Sync discovered modules to DB (now that Module table exists)
    if (this.options.syncToDatabase !== false) {
      await this.syncModulesToDatabase(manifests, { reconcile: true })
    }

    // 5b. Bootstrap ordering fixup: the firstModules that are `system:true`
    // seeded their menus during step 4, but at that moment their row in
    // the `modules` table didn't exist yet (step 5 creates it), so every
    // menu they wrote landed with app_id=NULL. Re-seed those system
    // first-modules now — seedFromManifest is idempotent (all upserts by
    // code), so this just backfills the correct app_id onto rows that
    // already exist.
    for (const manifest of firstModules) {
      if (manifest.system !== true) continue
      const loaded = this.modules.get(manifest.code)
      if (!loaded?.path) continue
      try {
        await this.seedFromManifest(manifest, loaded.path)
      } catch (e: any) {
        logger.warn(`Post-sync re-seed failed for system module "${manifest.code}": ${e.message}`)
      }
    }

    // 6. Filter normal modules by DB status
    const activeNormal = await this.filterByDatabaseStatus(normalModules)

    // 7. Load normal modules
    for (const manifest of activeNormal) {
      await this.loadAndInit(manifest, app, { bootOnly: true })
    }

    // 8. Load "last" modules (web)
    logger.info(`Loading ${lastModules.length} "last" modules: ${lastModules.map(m => m.code).join(', ')}`)
    for (const manifest of lastModules) {
      await this.loadAndInit(manifest, app, { bootOnly: true })
    }

    // 9. Single post-load validation pass — every model is now registered.
    this.deferValidation = false
    await this.flushDeferredValidation()

    // 10. Summary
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

    const scanDir = (dirPath: string, parentCode?: string) => {
      if (!fs.existsSync(dirPath)) return

      const items = fs.readdirSync(dirPath)
      for (const item of items) {
        const modulePath = path.join(dirPath, item)
        if (!fs.statSync(modulePath).isDirectory()) continue
        if (item === 'node_modules' || item.startsWith('.')) continue

        try {
          const manifest = this.readManifest(modulePath, item, parentCode)
          if (manifest) {
            manifests.push(manifest)
            // Nested sub-modules: if this module opts in via `submodules: true`,
            // recurse into its own `./modules/` directory (preferred layout used
            // by hrms/operations/finance). Children get their code prefixed
            // with the parent's so they namespace cleanly (e.g. `operations.products`).
            // Fallback: if no `./modules/` subdir exists, scan immediate child
            // directories that carry their own `manifest.json` — the flat layout
            // used by commerce, where each subdomain sits as a sibling folder.
            if (manifest.submodules) {
              const nestedDir = path.join(modulePath, 'modules')
              if (fs.existsSync(nestedDir)) {
                scanDir(nestedDir, manifest.code)
              } else {
                for (const sub of fs.readdirSync(modulePath)) {
                  if (sub === 'node_modules' || sub.startsWith('.')) continue
                  const subPath = path.join(modulePath, sub)
                  if (!fs.statSync(subPath).isDirectory()) continue
                  if (!fs.existsSync(path.join(subPath, 'manifest.json'))) continue
                  try {
                    const childManifest = this.readManifest(subPath, sub, manifest.code)
                    if (childManifest) manifests.push(childManifest)
                  } catch (e: any) {
                    logger.warn(`Skipping ${manifest.code}/${sub}: ${e.message}`)
                  }
                }
              }
            }
          }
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

  private readManifest(modulePath: string, dirName: string, parentCode?: string): ModuleManifest | null {
    const manifestPath = path.join(modulePath, 'manifest.json')
    const packagePath = path.join(modulePath, 'package.json')

    // For sub-modules, the effective code is `{parent}.{child}` unless the
    // child manifest explicitly opts out by setting an absolute `code`.
    const namespacedCode = (raw: any) => {
      const childCode = raw?.code || dirName
      if (!parentCode) return childCode
      // Allow children to opt out of namespacing with `code: "@absolute"` syntax
      if (typeof childCode === 'string' && childCode.startsWith('@')) return childCode.slice(1)
      // Skip if already namespaced
      if (typeof childCode === 'string' && childCode.startsWith(`${parentCode}.`)) return childCode
      return `${parentCode}.${childCode}`
    }

    if (fs.existsSync(manifestPath)) {
      const raw = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'))

      // Manifest schema validation — errors block the manifest from loading,
      // warnings surface in logs but allow the module through. This catches
      // typos and missing fields at discovery time rather than at runtime.
      const issues = ManifestValidator.validate(raw, manifestPath)
      const errors = issues.filter(i => i.severity === 'error')
      const warnings = issues.filter(i => i.severity === 'warning')
      for (const w of warnings) logger.warn(`  [${w.category}] ${w.message}`)
      if (errors.length > 0) {
        logger.error(`Manifest invalid (${manifestPath}):`)
        for (const e of errors) logger.error(`  [${e.category}] ${e.message}`)
        return null
      }

      // Three roles a manifest can play:
      //   • app       — `application: true` + `app` block (launcher tile)
      //   • extension — declares `extends: [...]` (inherits into other apps)
      //   • library   — neither (just registers models)
      // `application` is STRICTLY OPT-IN. A missing flag means "not an
      // app", regardless of whether an `app` block is present. The
      // ManifestValidator surfaces this so authors notice the mismatch.
      const extendsList: string[] = Array.isArray(raw.extends) ? raw.extends.filter((s: any) => typeof s === 'string') : []
      const isApplication = raw.application === true

      return {
        name: raw.name,
        code: namespacedCode(raw),
        version: raw.version || '1.0.0',
        description: raw.description,
        author: raw.author,
        category: raw.category,
        system: raw.system === true,
        application: isApplication,
        extends: extendsList.length > 0 ? extendsList : undefined,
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
        parent: parentCode,
        path: modulePath,
        submodules: raw.submodules === true,
      }
    }

    if (fs.existsSync(packagePath)) {
      const manifest = this.generateManifestFromPackageJson(modulePath, dirName)
      if (parentCode) {
        manifest.code = `${parentCode}.${manifest.code}`
        manifest.parent = parentCode
      }
      manifest.path = modulePath
      return manifest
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
        // Only `installed + active` modules run. Available/disabled/
        // missing rows stay dormant — their routes, models, and seeded
        // data are NOT registered until an admin clicks Install.
        if (record.status !== 'installed') {
          logger.info(`Skipping ${record.status} module: ${m.code} (run "Install" in Apps to activate)`)
          return false
        }
        if (record.isActive === false) {
          logger.info(`Skipping inactive module: ${m.code}`)
          return false
        }
        return true
      })
    } catch {
      // DB not ready or table doesn't exist — load all
      return manifests
    }
  }

  private async syncModulesToDatabase(manifests: ModuleManifest[], opts: { reconcile?: boolean } = {}): Promise<void> {
    try {
      const ModuleModel = ModelRegistry.getAllModels().get('modules')
      if (!ModuleModel) return

      // The `modules` table is platform-wide (multiTenant:false on the
      // Module model) — there is no tenant_id column. Every install/sync
      // writes the same global row regardless of which tenant triggered
      // it, which is intentional: a module being on disk is a property
      // of the deployment, not of any specific tenant.

      const now = new Date()
      for (const m of manifests) {
        try {
          const existing: any[] = await ModuleModel.findAll({
            where: { code: m.code },
            limit: 1,
          })

          // System modules auto-install — they're infrastructure, not
          // user-facing optional apps. Application modules ALWAYS
          // wait for explicit install via the Apps UI (Odoo-style),
          // regardless of NODE_ENV — the previous dev-mode auto-install
          // bypassed the user's choice and hid the install button
          // behind already-installed rows.
          //
          // Opt-in escape hatch for CI/scripted environments:
          // BUILDLISH_AUTO_INSTALL_APPS=true forces every app to
          // status='installed' on boot. Default (unset or anything
          // else) is the strict gate.
          const autoInstallApps = process.env.BUILDLISH_AUTO_INSTALL_APPS === 'true'
          const autoInstall = m.system === true || (autoInstallApps && m.application === true)
          const newRowStatus = autoInstall ? 'installed' : 'available'

          const data: Record<string, any> = {
            name: m.app?.name || m.name,
            code: m.code,
            version: m.version,
            description: m.app?.description || m.description || '',
            type: m.system ? 'system' : 'application',
            status: newRowStatus,
            application: m.application === true,
            isActive: autoInstall,
            isSystem: m.system || false,
            path: path.join(this.options.modulesPath, m.code),
            dependencies: JSON.stringify(m.dependencies || []),
            installedTables: JSON.stringify(m.models || []),
            extends: JSON.stringify(m.extends || []),
            author: m.author || 'Buildlish',
            category: m.app?.category || m.category || (m.system ? 'System' : 'Business'),
            icon: m.app?.icon || null,
            color: m.app?.color || null,
            sequence: m.app?.sequence || 10,
            lastSeenAt: now,
            installDate: autoInstall ? now : null,
          }

          if (existing.length > 0) {
            // Refresh metadata on every boot. Status is left ALONE for
            // user-installable modules — only metadata (name, version,
            // path, deps, extends, application flag) gets refreshed so
            // an admin's install/uninstall choice survives reboots.
            const updateData: any = {
              name: data.name,
              version: data.version,
              description: data.description,
              path: data.path,
              dependencies: data.dependencies,
              extends: data.extends,
              application: data.application,
              category: data.category,
              icon: data.icon,
              color: data.color,
              sequence: data.sequence,
              lastSeenAt: now,
            }
            // Only refresh installedTables when the row is currently
            // installed — for `available` rows it should stay empty,
            // and for `missing` rows the historical list is what the
            // uninstaller needs to tear down.
            if (existing[0].status === 'installed') {
              updateData.installedTables = data.installedTables
            }
            // System modules are always installed + active. Application
            // modules keep whatever state the admin set — UNLESS the dev
            // auto-install flag is on and the row is still stuck at the
            // default 'available'. In that case treat it as freshly
            // installed (covers existing tenants that pre-date this
            // auto-install logic).
            if (m.system) {
              updateData.isSystem = true
              updateData.type = 'system'
              updateData.status = 'installed'
              updateData.isActive = true
            } else if (autoInstall && existing[0].status === 'available') {
              updateData.status = 'installed'
              updateData.isActive = true
              updateData.installDate = now
              updateData.installedTables = data.installedTables
            }
            await ModuleModel.update(existing[0].id, updateData)
          } else {
            await ModuleModel.create(data)
          }
        } catch {
          // Silently skip — module record may already exist
        }
      }

      // Reconcile: any DB row whose code isn't in the discovered set has
      // been removed from disk. System modules are exempt — losing them
      // mid-deploy is a packaging bug, not an admin-uninstall event.
      //
      // Rows split into two buckets:
      //   • Never installed (status='available', no installDate) →
      //     DELETE. These are typically stale registrations from a
      //     manifest whose `code` was renamed; keeping them as ghost
      //     rows pollutes the launcher with duplicates.
      //   • Had an install footprint → mark `status='missing'` so the
      //     admin can tear it down via the UI without losing the
      //     installedTables snapshot the uninstaller needs.
      // Only the boot-time full sync reconciles. Install / upgrade pass a
      // single manifest — using *that* as the universe of discovered codes
      // would falsely treat every other row as stale and delete the lot.
      if (!opts.reconcile) {
        await this.seedAppCategoriesFromManifests(manifests)
        return
      }
      try {
        const allRecords: any[] = await ModuleModel.findAll({ limit: 1000 })
        const discoveredCodes = new Set(manifests.map(m => m.code))
        for (const row of allRecords) {
          if (row.isSystem) continue
          if (discoveredCodes.has(row.code)) continue
          // `installedTables` is now seeded from the manifest on every sync,
          // so it's no longer a "was installed" signal. `installDate` is —
          // it's only written when the row transitions to status='installed'.
          const everInstalled = !!row.installDate
          if (!everInstalled) {
            try { await ModuleModel.delete(row.id) } catch {}
            continue
          }
          if (row.status === 'missing') continue
          logger.warn(`Module "${row.code}" missing from disk — marking status='missing'. Uninstall via UI to clean up (tables: ${(row.installedTables || []).join(', ') || 'none recorded'}).`)
          await ModuleModel.update(row.id, {
            status: 'missing',
            isActive: false,
          })
        }
      } catch (e: any) {
        logger.warn(`Module reconciliation skipped: ${e.message}`)
      }

      // Seed app categories from the categories these manifests reference.
      // Done after the modules write so the category-side defaults can use
      // each module's colour/icon as a fallback for visual consistency.
      await this.seedAppCategoriesFromManifests(manifests)
    } catch {
      // Module table may not exist yet
    }
  }

  /**
   * Upsert `app_categories` rows for every category referenced by these
   * manifests. Admin-edited categories are NEVER overwritten — we only
   * fill blank fields and skip rows that already exist with edits.
   *
   * `kind` heuristic: anything in the platform's historical "system" set
   * (Administration / Technical / Tools / Interface) seeds as
   * `kind: 'system'` so it lands in the folded tile; everything else
   * defaults to `kind: 'workspace'`. Admins can flip this freely.
   */
  private async seedAppCategoriesFromManifests(manifests: ModuleManifest[]): Promise<void> {
    const CategoryModel = ModelRegistry.getAllModels().get('app_categories')
    if (!CategoryModel) return

    // Each category's visuals come from the manifests themselves — no
    // hardcoded palette. For a category code shared by multiple modules,
    // we pick the first manifest that ships explicit `app.icon` /
    // `app.color`. Anything missing falls back to a neutral placeholder
    // that admins can override per row via the Apps UI.
    interface CategoryDraft {
      icon: string
      color: string
      kind: 'workspace' | 'system'
    }
    const drafts = new Map<string, CategoryDraft>()
    for (const m of manifests) {
      const code = m.app?.category || m.category
      if (!code) continue
      const existing = drafts.get(code)
      // First manifest in the category wins for `icon`/`color`. A later
      // manifest only fills in fields the first one left empty.
      const icon = existing?.icon || m.app?.icon || ''
      const color = existing?.color || m.app?.color || ''
      // A category is "system" only if EVERY contributing module is a
      // system module — otherwise it's a user-facing workspace bucket.
      const kind: 'workspace' | 'system' =
        existing?.kind === 'workspace' ? 'workspace'
          : (m.system ? (existing?.kind ?? 'system') : 'workspace')
      drafts.set(code, { icon, color, kind })
    }

    for (const [code, draft] of drafts) {
      try {
        const existing: any[] = await CategoryModel.findAll({ where: { code }, limit: 1 })
        const icon = draft.icon || 'layout-grid'
        const color = draft.color || '#6366f1'
        if (existing.length > 0) {
          // Only backfill rows still using the neutral placeholder. Any
          // admin edit (different icon/color) is preserved.
          const row = existing[0]
          if (row.icon === 'layout-grid' && draft.icon) {
            await CategoryModel.update(row.id, { icon, color, kind: draft.kind })
          }
          continue
        }
        await CategoryModel.create({
          code,
          name: code,
          icon,
          color,
          sequence: 100,
          kind: draft.kind,
        })
      } catch {
        // Tenant context not set / table not ready — skip silently.
      }
    }
  }

  // ── Validation ──

  /**
   * Run the module-definition validator for a single manifest. Used both
   * for the post-load pass during `loadAll` and for one-off install paths
   * where deferred validation is not desirable.
   */
  private async runValidation(manifest: ModuleManifest, modulePath: string, knownTables?: Set<string>): Promise<void> {
    try {
      const report = await ModuleValidationEngine.validate(
        manifest, modulePath, { ...(this.options.validationOptions || {}), knownTables },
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

  /** Drain the deferred-validation queue. Called once at the end of `loadAll`. */
  private async flushDeferredValidation(): Promise<void> {
    if (!this.deferredValidationQueue.length) return
    logger.info(`Validating ${this.deferredValidationQueue.length} module(s)...`)
    const queue = this.deferredValidationQueue
    this.deferredValidationQueue = []
    // `this.knownTables` (built in loadAll from ALL discovered modules)
    // lets the view validator accept cross-module relations whose
    // target module isn't loaded here, instead of flagging them.
    for (const { manifest, modulePath } of queue) {
      await this.runValidation(manifest, modulePath, this.knownTables)
    }
  }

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

    // Server-only — module entrypoint path is runtime-computed.
    const mod = await import(/* @vite-ignore */ fullPath)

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

  /**
   * Run the module's lifecycle.
   *
   * `bootOnly` controls whether the boot path mutates persistent
   * state (menus, views, actions, app categories, default data).
   * Odoo semantics: a normal server start should NOT re-seed an
   * already-installed application module — that would overwrite
   * customisations and silently churn DB rows on every restart.
   * Only explicit install/upgrade/reload commands are allowed to
   * write seed data.
   *
   * System modules (`manifest.system === true`) ignore this gate
   * because their menus/views are infrastructure the rest of the
   * shell relies on (the launcher's Apps tile, the base menus, the
   * documents system surfaces). For those, idempotent re-seeding
   * on boot is the lesser evil.
   *
   * `initialize()` and `generateApis()` still run unconditionally —
   * models must be in the registry and routes must be mounted for
   * the data to be reachable at all. The "no DDL changes" half of
   * the requirement is best handled inside individual modules
   * (e.g. by gating `BaseModel.createAllTables()` on a global
   * flag); this method just owns the seed-skip half.
   */
  private async initializeModule(
    loaded: LoadedModule,
    app: Express,
    opts: { bootOnly?: boolean } = {},
  ): Promise<void> {
    const { manifest, instance } = loaded
    const skipSeed = !!opts.bootOnly && manifest.system !== true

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

      if (!skipSeed && typeof instance.seed === 'function') {
        await instance.seed()
      }
      // Don't claim 'seeded' when seeding was skipped — installModule
      // reads this status to decide whether menus/views still need to run.
      loaded.status = skipSeed ? 'apis_generated' : 'seeded'
    } else if (manifest.initFunction) {
      // Function-based module (e.g., web): call the function with app
      await instance(app)
      loaded.status = 'seeded'
    }

    if (skipSeed) {
      // Code-only boot for an already-installed application module:
      // models registered, routes mounted, but menus/views/actions
      // left untouched. Reinstall/upgrade is the way to refresh.
      return
    }

    // Generic seeding from manifest (apps, menus, views)
    await this.seedFromManifest(manifest, loaded.path)
  }

  private async loadAndInit(
    manifest: ModuleManifest,
    app: Express,
    opts: { bootOnly?: boolean } = {},
  ): Promise<void> {
    if (this.modules.has(manifest.code)) return // Already loaded

    // Prefer the path captured during discovery (handles namespaced sub-module
    // codes like `operations.products` that don't match `modulesPath/{code}`).
    const modulePath = manifest.path || path.join(this.options.modulesPath, manifest.code)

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

      await this.initializeModule(loaded, app, { bootOnly: opts.bootOnly })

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
    // Validate module definitions before seeding. During a full `loadAll`
    // boot, defer this to a single post-load pass — per-module validation
    // mid-boot floods logs with "Model X not found in ModelRegistry"
    // warnings for cross-module references that resolve once every module
    // has finished registering.
    if (this.options.enableValidation !== false) {
      if (this.deferValidation) {
        this.deferredValidationQueue.push({ manifest, modulePath })
      } else {
        await this.runValidation(manifest, modulePath)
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
        } catch (e: any) {
          logger.warn(`Menu upsert failed for "${data.code}" (module ${manifest.code}): ${e.message}`)
          return null
        }
      }

      // Seed menu entries — recursive so manifests can nest as deeply as
      // they want. A menu is a "group" only at the top level (visually a
      // section header in the sidebar); everything below is a "menu" so the
      // renderer attaches the icon and uses a collapsible row.
      const seedMenuTree = async (
        node: MenuDefinition,
        ctx: { parentId?: string; level: number; topLevel: boolean },
      ): Promise<void> => {
        const hasChildren = !!(node.children && node.children.length > 0)
        const isTopGroup = ctx.topLevel && hasChildren
        const record = await upsertMenu({
          name: node.name,
          code: node.code,
          model: node.model,
          view_id: node.view_id,
          view_type: node.view_type,
          icon: node.icon,
          sequence: node.sequence,
          parent_id: ctx.parentId,
          app_id: appId,
          level: ctx.level,
          type: isTopGroup ? 'group' : 'menu',
          action_type: hasChildren ? undefined : (node.model ? 'view' : undefined),
          is_active: true,
          metadata: node.metadata || (isTopGroup ? { defaultOpen: false } : undefined),
        })
        if (!hasChildren || !record) return
        const childCodes = new Set<string>()
        for (const child of node.children!) {
          childCodes.add(child.code)
          await seedMenuTree(child, {
            parentId: (record as any).id,
            level: ctx.level + 1,
            topLevel: false,
          })
        }
        // Prune children no longer in the definition.
        try {
          const existing: any[] = await MenuModel.findAll({ where: { parent_id: (record as any).id } })
          for (const row of existing) {
            if (!childCodes.has(row.code)) {
              try { await MenuModel.delete(row.id) } catch {}
            }
          }
        } catch {}
      }

      for (const menuDef of menus) {
        await seedMenuTree(menuDef, { level: 0, topLevel: true })
      }

    } catch (e: any) {
      logger.warn(`Menu seeding aborted for module "${manifest.code}": ${e.message}`)
    }
  }

  private async seedViewsForModule(manifest: ModuleManifest, modulePath: string): Promise<void> {
    try {
      const ViewModel = ModelRegistry.getAllModels().get('views')
      if (!ViewModel) return

      // ── Step 1: gather views from `views/index.ts` (hand-authored) ──
      const customViews = await this.loadCustomViews(manifest, modulePath)

      // ── Step 2: auto-generate views for every model with `autoView` ──
      const autoViews = await this.generateAutoViewsForModule(manifest)

      // ── Step 3: merge — custom views replace auto views with same id ──
      const byId = new Map<string, any>()
      for (const v of autoViews) byId.set(v.id, v)
      for (const v of customViews) byId.set(v.id, v)
      const allViews = Array.from(byId.values())

      if (allViews.length === 0) return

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
        const autoCount = autoViews.length
        const customCount = customViews.length
        logger.info(
          `Seeded ${seeded}/${allViews.length} views for ${manifest.code}` +
          (autoCount > 0 ? ` (${autoCount} auto, ${customCount} custom)` : ''),
        )
      }
    } catch (e: any) {
      if (e?.code !== 'MODULE_NOT_FOUND') {
        logger.warn(`Views seeding failed for ${manifest.code}: ${e.message || e}`)
      }
    }
  }

  /** Load hand-authored views from `{module}/views/index.ts`, if present. */
  private async loadCustomViews(manifest: ModuleManifest, modulePath: string): Promise<any[]> {
    const viewsIndexPath = path.join(modulePath, 'views', 'index.ts')
    const viewsIndexJsPath = path.join(modulePath, 'views', 'index.js')

    let viewsPath: string | null = null
    if (fs.existsSync(viewsIndexPath)) viewsPath = viewsIndexPath
    else if (fs.existsSync(viewsIndexJsPath)) viewsPath = viewsIndexJsPath
    if (!viewsPath) return []

    try {
      const viewModule = await this.freshImport(viewsPath)
      const vm = viewModule.default || viewModule
      const found: any[] =
        viewModule.allViews || vm.allViews ||
        viewModule[`all${manifest.name.replace(/\s/g, '')}Views`] || vm[`all${manifest.name.replace(/\s/g, '')}Views`] ||
        viewModule[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] || vm[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] ||
        (Array.isArray(viewModule.default) ? viewModule.default : [])
      if (!Array.isArray(found)) {
        // Imported successfully but no recognised export shape — log
        // so a typo in the export name doesn't silently 0-out views.
        logger.warn(
          `[${manifest.code}] views/index.ts loaded but no \`allViews\` export found. Available keys: ${Object.keys(viewModule).join(', ')}`,
        )
        return []
      }
      return found
    } catch (e: any) {
      // Don't fail boot, but stop swallowing the cause — silent failures
      // here cost hours debugging "missing view" warnings on the client.
      logger.warn(
        `[${manifest.code}] failed to import views/index.ts: ${e?.message || e}`,
      )
      return []
    }
  }

  /**
   * Generate views from every registered model whose @Model options
   * declare `autoView: true | {...}`. Scoped to this module's table list
   * so cross-module models don't get re-generated for every module load.
   */
  private async generateAutoViewsForModule(manifest: ModuleManifest): Promise<any[]> {
    const tables = new Set(manifest.models || [])
    if (tables.size === 0) return []

    const { generateAutoViews } = await import('../view/AutoViewGenerator.js')
    const out: any[] = []
    for (const [tableName, ModelClass] of ModelRegistry.getAllModels()) {
      if (!tables.has(tableName)) continue
      const opts = (ModelClass as any).options
      if (!opts || !opts.autoView) continue
      try {
        out.push(...generateAutoViews(ModelClass, { module: manifest.code }))
      } catch (e: any) {
        logger.warn(`autoView generation failed for ${tableName}: ${e?.message || e}`)
      }
    }
    return out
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
          // If the author already namespaced the xmlid (e.g. 'asset.dep_sl_monthly'
          // — Odoo-style 'module.identifier' format), respect that and do
          // NOT add a second prefix. Auto-prefix only bare ids like 'stage_new'
          // so each module's bare records stay collision-free across modules.
          // Without this rule, a module named "assets" silently produced
          // 'assets.asset.dep_sl_monthly' and every `ref:asset.dep_sl_monthly`
          // failed to resolve.
          const fullXmlid = xmlid.includes('.') ? xmlid : `${manifest.code}.${xmlid}`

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
   *
   * Fallback lookup: if the literal xmlid isn't found, try a SUFFIX
   * match on `.name`. This catches rows from older installs where the
   * loader double-prefixed (e.g. 'assets.asset.dep_sl_monthly' is the
   * stored name but the author writes `ref:asset.dep_sl_monthly`).
   * After this fix + re-seed, the literal lookup wins and the fallback
   * never fires — it's only there so legacy DB rows keep resolving
   * during the cut-over.
   */
  static async resolveRef(xmlid: string): Promise<string | null> {
    const ModuleDataModel = ModelRegistry.getAllModels().get('module_data')
    if (!ModuleDataModel) return null

    try {
      const entries: any[] = await ModuleDataModel.findAll({
        where: { name: xmlid },
        limit: 1,
      })
      if (entries.length > 0) return (entries[0] as any).res_id

      // Fallback — look for any row whose name ends with `.<xmlid>`.
      // Cheaper than a LIKE scan because module_data.name is indexed,
      // but we have to fetch a small page and filter in-process since
      // the BaseModel where DSL doesn't expose suffix-match. 50 is
      // plenty for any sane module (most have a few hundred xmlids
      // total across the whole install).
      const all: any[] = await ModuleDataModel.findAll({ limit: 1000 })
      const suffix = `.${xmlid}`
      const match = all.find((r: any) => typeof r.name === 'string' && r.name.endsWith(suffix))
      return match ? (match as any).res_id : null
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
