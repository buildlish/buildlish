import type { ModuleManifest } from '../types'
import type { ValidationReport, ValidationOptions, ValidationIssue } from './types'
import { ViewDefinitionValidator } from './ViewDefinitionValidator'
import { MenuDefinitionValidator } from './MenuDefinitionValidator'
import { ActionDefinitionValidator } from './ActionDefinitionValidator'
import { DataFileValidator } from './DataFileValidator'
import { Logger } from '../../logger'
import fs from 'fs'
import path from 'path'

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

    // Views
    if (!skipSet.has('view')) {
      const views = loadedData?.views || await this.tryLoadViews(modulePath, manifest)
      if (views && views.length > 0) {
        allIssues.push(...ViewDefinitionValidator.validate(views))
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
    }
  }

  static logReport(report: ValidationReport): void {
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
