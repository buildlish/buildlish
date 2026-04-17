import type { BaseModel } from './BaseModel'
import type { ModelMixin, ModelSchema } from './base/types'
import { logger } from '../logger'

/**
 * Defines how one module extends a model owned by another module.
 *
 * This is the Buildlish equivalent of Odoo's `_inherit` without `_name` —
 * it lets modules add fields, hooks, onchange handlers, method overrides,
 * and computed fields to models they don't own.
 */
export interface ModelExtension {
  /** Code of the extending module (e.g., "crm") */
  module: string

  /** New fields to add to the model schema. Existing fields are never overwritten. */
  fields?: ModelSchema

  /** Lifecycle hooks to append (run after existing hooks) */
  hooks?: ModelMixin['hooks']

  /** Onchange handlers to add: { watchedField: 'methodName' } */
  onchange?: Record<string, string>

  /**
   * Method overrides. Each override receives the original method as the first argument,
   * allowing super-call patterns:
   *
   * ```typescript
   * overrides: {
   *   actionConfirm: async (original, ids, params) => {
   *     // Pre-processing
   *     const result = await original(ids, params)
   *     // Post-processing
   *     return result
   *   }
   * }
   * ```
   */
  overrides?: Record<string, Function>

  /**
   * Computed field specifications. Fields referenced here must also be declared
   * in `fields` (or already exist on the model).
   */
  computed?: Record<string, {
    compute: string
    depends?: string[]
    virtual?: boolean
  }>

  /** Server action definitions to merge into the model */
  actions?: Record<string, any>

  /** View defaults to merge (list/form view-level config) */
  viewDefaults?: any
}

/**
 * Applies a model extension to an already-registered model class.
 *
 * Mutates the model's static properties (schema, _mixinHooks, onchange, etc.)
 * so that the extension's fields, hooks, and overrides take effect for all
 * subsequent CRUD operations.
 */
export function applyExtension(
  modelClass: typeof BaseModel,
  tableName: string,
  ext: ModelExtension
): void {
  // 1. Fields — merge new fields only (never overwrite existing)
  if (ext.fields) {
    for (const [name, def] of Object.entries(ext.fields)) {
      if (modelClass.schema[name]) {
        logger.warn(
          `Extension from "${ext.module}" skipped existing field "${name}" on ${tableName}`
        )
        continue
      }
      modelClass.schema[name] = def
    }
  }

  // 2. Hooks — append to _mixinHooks array
  if (ext.hooks) {
    const mixinHooks: ModelMixin['hooks'][] = (modelClass as any)._mixinHooks || []
    mixinHooks.push(ext.hooks)
    ;(modelClass as any)._mixinHooks = mixinHooks
  }

  // 3. Onchange — merge handler mappings
  if (ext.onchange) {
    if (!modelClass.onchange) {
      modelClass.onchange = {}
    }
    for (const [field, methodName] of Object.entries(ext.onchange)) {
      modelClass.onchange[field] = methodName
    }
  }

  // 4. Overrides — wrap existing static methods with super-call pattern
  if (ext.overrides) {
    for (const [methodName, newFn] of Object.entries(ext.overrides)) {
      const original = (modelClass as any)[methodName]
      ;(modelClass as any)[methodName] = async function (this: any, ...args: any[]) {
        return (newFn as Function).call(this, original?.bind(this), ...args)
      }
    }
  }

  // 5. Computed fields — augment schema with compute/depends/virtual
  if (ext.computed) {
    for (const [field, spec] of Object.entries(ext.computed)) {
      if (!modelClass.schema[field]) {
        logger.warn(
          `Extension from "${ext.module}": computed spec for "${field}" skipped — field not in schema on ${tableName}`
        )
        continue
      }
      modelClass.schema[field].compute = spec.compute
      if (spec.depends) modelClass.schema[field].depends = spec.depends
      if (spec.virtual !== undefined) modelClass.schema[field].virtual = spec.virtual
    }
  }

  // 6. Actions — shallow merge
  if (ext.actions) {
    if (!modelClass.actions) {
      modelClass.actions = {}
    }
    Object.assign(modelClass.actions, ext.actions)
  }

  // 7. View defaults — shallow merge
  if (ext.viewDefaults) {
    if (!modelClass.viewDefaults) {
      modelClass.viewDefaults = {}
    }
    if (ext.viewDefaults.list) {
      modelClass.viewDefaults.list = { ...modelClass.viewDefaults.list, ...ext.viewDefaults.list }
    }
    if (ext.viewDefaults.form) {
      modelClass.viewDefaults.form = { ...modelClass.viewDefaults.form, ...ext.viewDefaults.form }
    }
  }

  logger.info(`Model extension applied: ${ext.module} → ${tableName}`)
}
