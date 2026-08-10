import type { ModuleManifest } from '../types'
import type { ValidationReport, ValidationOptions, ValidationIssue, AutoFixSummary } from './types'
import { ViewDefinitionValidator } from './ViewDefinitionValidator'
import { MenuDefinitionValidator } from './MenuDefinitionValidator'
import { ActionDefinitionValidator } from './ActionDefinitionValidator'
import { DataFileValidator } from './DataFileValidator'
import { autoFixIssues } from './AutoFixer'
import { Logger } from '../../logger'
import fs from 'fs'
import path from 'path'
// Cache-bust helper uses CJS require.cache; provision a require for it.
import { createRequire as __createRequire } from 'module'
const require = __createRequire(import.meta.url)

const logger = new Logger()

export class ModuleValidationEngine {
  /**
   * Run all validators against a module's definitions.
   *
   * @param manifest   - The parsed module manifest
   * @param modulePath - Absolute path to the module directory
   * @param options    - Validation behavior config
   * @param loadedData - Pre-loaded data if already imported by ModuleLoader
   */
  static async validate(
    manifest: ModuleManifest,
    modulePath: string,
    options: ValidationOptions = {},
    loadedData?: {
      views?: any[]
      menus?: any[]
      actions?: any[]
      dataFiles?: Array<{ filePath: string; data: any }>
    },
  ): Promise<ValidationReport> {
    const start = performance.now()
    const allIssues: ValidationIssue[] = []
    let itemsChecked = 0
    const skipSet = new Set(options.skip || [])

    // Warm the module's own model classes before validating anything
    // that references them (views, menus, actions, data). Without this
    // step, validating a non-installed module (or running validation
    // via a CLI before `initialize()` fires the @Model decorators)
    // produces "Model X not found in ModelRegistry" errors even though
    // the model files exist on disk. Warming is idempotent — importing
    // an already-loaded module is a cache hit.
    await this.warmModelsFromDisk(modulePath).catch(() => {})

    // Views
    if (!skipSet.has('view')) {
      const views = loadedData?.views || await this.tryLoadViews(modulePath, manifest)
      if (views && views.length > 0) {
        allIssues.push(...ViewDefinitionValidator.validate(views, options.knownTables))
        itemsChecked += views.length
      }
    }

    // Menus
    if (!skipSet.has('menu')) {
      const menus = loadedData?.menus || await this.tryLoadMenus(modulePath)
      if (menus && menus.length > 0) {
        allIssues.push(...MenuDefinitionValidator.validate(menus))
        itemsChecked += this.countMenuItems(menus)
      }
    }

    // Actions
    if (!skipSet.has('action')) {
      const actions = loadedData?.actions || await this.tryLoadActions(modulePath)
      if (actions && actions.length > 0) {
        allIssues.push(...ActionDefinitionValidator.validate(actions))
        itemsChecked += actions.length
      }
    }

    // Data files
    if (!skipSet.has('data') && options.validateDataFiles !== false) {
      const dataFiles = loadedData?.dataFiles || await this.tryLoadDataFiles(manifest, modulePath)
      if (dataFiles && dataFiles.length > 0) {
        allIssues.push(...DataFileValidator.validate(dataFiles))
        itemsChecked += dataFiles.reduce((sum, df) => sum + (df.data?.records?.length || 0), 0)
      }
    }

    // Optional auto-fix pass. Runs before the report is finalized so
    // the surviving errors/warnings reflect what remains AFTER fixes.
    // We re-run validators when fixes were applied — otherwise the
    // report would still list issues we just corrected on disk.
    let autofix: AutoFixSummary | undefined
    const wantAutofix = options.autofix === true || process.env.BUILDLISH_VALIDATE_AUTOFIX === '1'
    if (wantAutofix && allIssues.length > 0) {
      autofix = await this.runAutoFix(allIssues, modulePath, options, manifest.code)
      // Re-validate views only if fixes were applied — that's the
      // only surface AutoFixer touches today. Menus / actions / data
      // are unchanged, so keep their issues.
      if (autofix.applied > 0 && !skipSet.has('view')) {
        const viewIssuesBefore = allIssues.filter(i => i.category === 'view')
        const nonView = allIssues.filter(i => i.category !== 'view')
        const revalidatedViews = await this.tryLoadViews(modulePath, manifest)
        const freshViewIssues = revalidatedViews && revalidatedViews.length > 0
          ? ViewDefinitionValidator.validate(revalidatedViews, options.knownTables)
          : viewIssuesBefore
        allIssues.length = 0
        allIssues.push(...nonView, ...freshViewIssues)
      }
    }

    const errors = allIssues.filter(i => i.severity === 'error')
    const warnings = allIssues.filter(i => i.severity === 'warning')
    const durationMs = Math.round(performance.now() - start)

    return {
      module: manifest.code,
      valid: errors.length === 0,
      errors,
      warnings,
      itemsChecked,
      durationMs,
      ...(autofix ? { autofix } : {}),
    }
  }

  /**
   * Run AutoFixer over collected issues. Isolated so tests can stub it
   * and the main validate() path stays readable.
   */
  private static async runAutoFix(
    issues: ValidationIssue[],
    modulePath: string,
    options: ValidationOptions,
    moduleCode: string,
  ): Promise<AutoFixSummary> {
    // AutoFixer needs a knownTables set to avoid guessing relations
    // to tables no module actually declares. If the caller didn't
    // supply one, best effort is empty — inference will still work
    // for the common naming-convention hints (users, companies, …).
    const knownTables = options.knownTables ?? new Set<string>()
    const results = await autoFixIssues(issues, {
      modulePath,
      knownTables,
      dryRun: options.autofixDryRun === true,
    })

    let applied = 0, suggested = 0
    const entries: AutoFixSummary['entries'] = []
    for (const r of results) {
      const isFix =
        r.kind === 'many2one_relation_inferred' ||
        r.kind === 'many2one_reference_renamed' ||
        r.kind === 'relation_typo_corrected'
      if (isFix && r.applied) applied++
      else if (isFix || r.kind === 'suggestion_only') suggested++
      // Skip pure noise (`skipped` with "no auto-fix rule …") to keep the log short.
      if (isFix || r.kind === 'suggestion_only') {
        entries.push({
          module: moduleCode,
          file: r.file,
          kind: r.kind,
          message: r.message,
          applied: r.applied,
        })
      }
    }
    return { applied, suggested, entries }
  }

  static logReport(report: ValidationReport): void {
    // Auto-fix summary — logged first so the reader sees what was
    // repaired before scanning the surviving problems.
    if (report.autofix && (report.autofix.applied > 0 || report.autofix.suggested > 0)) {
      const { applied, suggested } = report.autofix
      logger.info(`Module "${report.module}" auto-fix: ${applied} applied, ${suggested} suggested`)
      for (const entry of report.autofix.entries) {
        const tag = entry.applied ? 'FIXED' : 'SUGGEST'
        const where = entry.file ? ` (${path.basename(entry.file)})` : ''
        logger.info(`  [${tag}]${where} ${entry.message}`)
      }
    }

    if (report.valid && report.warnings.length === 0) {
      if (report.itemsChecked > 0) {
        logger.info(`Module "${report.module}" validation passed (${report.itemsChecked} items, ${report.durationMs}ms)`)
      }
      return
    }

    if (report.errors.length > 0) {
      logger.error(`Module "${report.module}" validation: ${report.errors.length} error(s)`)
      for (const err of report.errors) {
        logger.error(`  [${err.category}] ${err.path}: ${err.message}`)
      }
    }

    if (report.warnings.length > 0) {
      logger.warn(`Module "${report.module}" validation: ${report.warnings.length} warning(s)`)
      for (const warn of report.warnings) {
        logger.warn(`  [${warn.category}] ${warn.path}: ${warn.message}`)
      }
    }
  }

  // ── File loading helpers (mirrors ModuleLoader import logic) ──

  /** Cache-busting import — same as ModuleLoader.freshImport() */
  private static async freshImport(filePath: string): Promise<any> {
    const absPath = path.resolve(filePath)
    try {
      const resolved = require.resolve(absPath)
      delete require.cache[resolved]
    } catch {
      // Not in require cache
    }
    // Server-only path — runtime-computed, intentionally hidden from
    // Vite's static analyzer.
    return import(/* @vite-ignore */ `${absPath}?t=${Date.now()}`)
  }

  /**
   * Import every `models/*.model.ts` (or the `models/index.ts`
   * roll-up if present) in the module. The side effect we care about
   * is the `@Model` decorator firing — that populates BaseModel.models
   * with the class, so ModelResolver can find it by class name AND
   * by table name.
   *
   * Without this, validating a module whose `initialize()` never ran
   * (uninstalled apps, CI-time validation, standalone `pnpm validate`)
   * emits false "Model X not found" errors even though the class file
   * exists on disk. This helper is the fix.
   *
   * Idempotent: repeat imports are Node module-cache hits (no
   * `?t=…` cache-busting, unlike freshImport, because we WANT to
   * reuse an already-registered class).
   *
   * Best-effort: any failure — missing dir, bad TS, import error —
   * is swallowed and validation continues. A real problem will show
   * up later as its own error via the standard code path.
   */
  private static async warmModelsFromDisk(modulePath: string): Promise<void> {
    const modelsDir = path.join(modulePath, 'models')
    if (!fs.existsSync(modelsDir)) return

    // Prefer the roll-up. `models/index.ts` typically imports every
    // .model.ts, so one import fires all decorators in the right order.
    const indexTs = path.join(modelsDir, 'index.ts')
    const indexJs = path.join(modelsDir, 'index.js')
    const indexFile = fs.existsSync(indexTs) ? indexTs : fs.existsSync(indexJs) ? indexJs : null
    if (indexFile) {
      try {
        await import(/* @vite-ignore */ path.resolve(indexFile))
        return
      } catch {
        // Fall through to per-file scan — some modules ship models/
        // without an index.
      }
    }

    // Per-file fallback. Import in a stable, alphabetical order so
    // decorator side effects are deterministic across runs.
    let entries: string[] = []
    try {
      entries = fs.readdirSync(modelsDir)
    } catch { return }
    entries = entries.filter((n) => /\.model\.(ts|js)$/.test(n)).sort()
    for (const name of entries) {
      const abs = path.resolve(path.join(modelsDir, name))
      try {
        await import(/* @vite-ignore */ abs)
      } catch { /* ignore — individual model files may have deep dep issues in a stale checkout */ }
    }
  }

  private static async tryLoadViews(modulePath: string, manifest: ModuleManifest): Promise<any[] | null> {
    const tsPath = path.join(modulePath, 'views', 'index.ts')
    const jsPath = path.join(modulePath, 'views', 'index.js')
    const viewsPath = fs.existsSync(tsPath) ? tsPath : fs.existsSync(jsPath) ? jsPath : null
    if (!viewsPath) return null

    try {
      const viewModule = await this.freshImport(viewsPath)
      const vm = viewModule.default || viewModule
      return (
        viewModule.allViews || vm.allViews ||
        viewModule[`all${manifest.name.replace(/\s/g, '')}Views`] ||
        vm[`all${manifest.name.replace(/\s/g, '')}Views`] ||
        viewModule[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] ||
        vm[`all${manifest.code.charAt(0).toUpperCase() + manifest.code.slice(1)}Views`] ||
        (Array.isArray(viewModule.default) ? viewModule.default : null)
      )
    } catch {
      return null
    }
  }

  private static async tryLoadMenus(modulePath: string): Promise<any[] | null> {
    const tsPath = path.join(modulePath, 'menus', 'index.ts')
    const jsPath = path.join(modulePath, 'menus', 'index.js')
    const menusPath = fs.existsSync(tsPath) ? tsPath : fs.existsSync(jsPath) ? jsPath : null
    if (!menusPath) return null

    try {
      const menuModule = await this.freshImport(menusPath)
      return (
        menuModule.menus || menuModule.allMenus ||
        menuModule.default?.menus || menuModule.default?.allMenus ||
        (Array.isArray(menuModule.default) ? menuModule.default : null)
      )
    } catch {
      return null
    }
  }

  private static async tryLoadActions(modulePath: string): Promise<any[] | null> {
    const tsPath = path.join(modulePath, 'actions', 'index.ts')
    const jsPath = path.join(modulePath, 'actions', 'index.js')
    const actionsPath = fs.existsSync(tsPath) ? tsPath : fs.existsSync(jsPath) ? jsPath : null
    if (!actionsPath) return null

    try {
      const actionModule = await this.freshImport(actionsPath)
      return (
        actionModule.actions || actionModule.allActions ||
        actionModule.default?.actions || actionModule.default?.allActions ||
        (Array.isArray(actionModule.default) ? actionModule.default : null)
      )
    } catch {
      return null
    }
  }

  private static async tryLoadDataFiles(
    manifest: ModuleManifest,
    modulePath: string,
  ): Promise<Array<{ filePath: string; data: any }> | null> {
    const files = manifest.data
    if (!files || files.length === 0) return null

    const result: Array<{ filePath: string; data: any }> = []
    for (const filePath of files) {
      const fullPath = path.join(modulePath, filePath)
      if (!fs.existsSync(fullPath)) continue
      try {
        const fileModule = await this.freshImport(fullPath)
        const data = fileModule.default || fileModule.data
        if (data) result.push({ filePath, data })
      } catch {
        // Skip unloadable files
      }
    }
    return result.length > 0 ? result : null
  }

  private static countMenuItems(menus: any[]): number {
    let count = 0
    for (const menu of menus) {
      count++
      if (menu.children && Array.isArray(menu.children)) {
        count += this.countMenuItems(menu.children)
      }
    }
    return count
  }
}
