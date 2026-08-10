import { BaseModel } from './BaseModel'
import { logger } from '../logger'
import type { ModelExtension } from './ModelExtension'
import { applyExtension } from './ModelExtension'

// Back the registry state with a process-global symbol so all import
// paths share the SAME underlying store. Without this, the ESM +
// CJS-interop world produces two ModelRegistry class objects (one per
// resolution path: package-specifier vs absolute-file-URL), each with
// its own static `models` map. Base would register into one map while
// the gateway's API router queried the other, producing 404s like
// "Model timezones not found in registry" even though boot logged
// "Model registered: timezones".
interface RegistryState {
  models: Map<string, typeof BaseModel>
  initialized: boolean
  pendingExtensions: Map<string, ModelExtension[]>
  appliedExtensions: Map<string, ModelExtension[]>
}
const REGISTRY_KEY = Symbol.for('@buildlish/core.ModelRegistry')
type GlobalWithRegistry = typeof globalThis & { [REGISTRY_KEY]?: RegistryState }
const __g = globalThis as GlobalWithRegistry
const __state: RegistryState =
  __g[REGISTRY_KEY] ?? (__g[REGISTRY_KEY] = {
    models: new Map(),
    initialized: false,
    pendingExtensions: new Map(),
    appliedExtensions: new Map(),
  })

export class ModelRegistry {
  // Static accessors proxy to the global state so duplicate class
  // objects (loaded via different ESM URLs) still operate on one map.
  private static get models(): Map<string, typeof BaseModel> { return __state.models }
  private static get initialized(): boolean { return __state.initialized }
  private static set initialized(v: boolean) { __state.initialized = v }
  private static get pendingExtensions(): Map<string, ModelExtension[]> { return __state.pendingExtensions }
  private static get appliedExtensions(): Map<string, ModelExtension[]> { return __state.appliedExtensions }

  static register(name: string, model: typeof BaseModel) {
    this.models.set(name, model)
    logger.info(`Model ${name} registered`)
  }

  static deregister(name: string): boolean {
    const deleted = this.models.delete(name)
    if (deleted) {
      logger.info(`Model ${name} deregistered`)
    }
    return deleted
  }

  static get(name: string): typeof BaseModel | undefined {
    return this.models.get(name)
  }

  static getAll(): Map<string, typeof BaseModel> {
    return this.models
  }

  static getAllModels(): Map<string, typeof BaseModel> {
    return new Map(this.models)
  }

  static async initialize() {
    if (this.initialized) return

    logger.info('Initializing model registry...')

    // Create all tables
    for (const [name, model] of this.models) {
      try {
        await model.createTable(model)
        logger.info(`Table for ${name} initialized`)
      } catch (error) {
        logger.error(`Failed to initialize table for ${name}`, error)
      }
    }

    this.initialized = true
    logger.info('Model registry initialized')
  }

  static async syncDatabase() {
    logger.info('Syncing database schema...')

    for (const [name, model] of this.models) {
      try {
        await model.createTable(model)
      } catch (error) {
        logger.error(`Failed to sync ${name}`, error)
      }
    }

    logger.info('Database schema synced')
  }

  static list(): string[] {
    return Array.from(this.models.keys())
  }

  static clear() {
    this.models.clear()
    this.pendingExtensions.clear()
    this.appliedExtensions.clear()
    this.initialized = false
  }

  /**
   * Extend a model owned by another module. Adds fields, hooks, onchange,
   * method overrides, computed fields, actions, and viewDefaults.
   *
   * If the target model is already registered, the extension is applied
   * immediately. Otherwise it is queued and auto-applied when the model
   * registers (handles load-order edge cases).
   */
  static extend(tableName: string, extension: ModelExtension): void {
    const model = this.models.get(tableName)
    if (model) {
      applyExtension(model, tableName, extension)
      const applied = this.appliedExtensions.get(tableName) || []
      applied.push(extension)
      this.appliedExtensions.set(tableName, applied)
    } else {
      const pending = this.pendingExtensions.get(tableName) || []
      pending.push(extension)
      this.pendingExtensions.set(tableName, pending)
      logger.info(`Extension from "${extension.module}" queued for "${tableName}" (not yet registered)`)
    }
  }

  /**
   * Apply any pending extensions for a model that just registered.
   * Called from BaseModel.register() after the model is added to the registry.
   */
  static applyPendingExtensions(tableName: string): void {
    const pending = this.pendingExtensions.get(tableName)
    if (!pending?.length) return

    const model = this.models.get(tableName)
    if (!model) return

    for (const ext of pending) {
      applyExtension(model, tableName, ext)
      const applied = this.appliedExtensions.get(tableName) || []
      applied.push(ext)
      this.appliedExtensions.set(tableName, applied)
    }
    this.pendingExtensions.delete(tableName)
    logger.info(`Applied ${pending.length} pending extension(s) for "${tableName}"`)
  }

  /**
   * Get all applied extensions for a model.
   */
  static getExtensions(tableName: string): ModelExtension[] {
    return this.appliedExtensions.get(tableName) || []
  }
}