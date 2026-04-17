import { BaseModel, ModelRegistry, logger } from '@buildlish/core'
import { MakerModel } from '../models/MakerModel.model'

/**
 * MakerModelLoader — On startup, reads all active MakerModel records,
 * creates dynamic model classes, registers them in ModelRegistry,
 * and ensures their tables exist via DDLManager.
 */
export class MakerModelLoader {
  /**
   * Load all active Maker models and register them dynamically.
   * Called during MakerModule.initialize() AFTER maker tables exist.
   */
  static async loadAll(): Promise<number> {
    try {
      const models = await MakerModel.findAll<any>({
        where: { status: 'active' },
        orderBy: [{ field: 'sequence', direction: 'asc' }],
      })

      if (!models.data || models.data.length === 0) {
        return 0
      }

      let loaded = 0
      for (const record of models.data) {
        try {
          await this.registerDynamicModel(record)
          loaded++
        } catch (err: any) {
          logger.error(`[Maker] Failed to load model "${record.tableName}": ${err.message}`)
          // Mark as error so it doesn't block next startup
          await MakerModel.update(record.id, { status: 'error' })
        }
      }

      logger.info(`[Maker] Loaded ${loaded} dynamic model(s)`)
      return loaded
    } catch (err: any) {
      // Table might not exist on first run — that's fine
      if (err.message?.includes('does not exist')) {
        return 0
      }
      logger.error(`[Maker] MakerModelLoader.loadAll failed: ${err.message}`)
      return 0
    }
  }

  /**
   * Register a single dynamic model from a MakerModel record.
   */
  static async registerDynamicModel(record: any): Promise<void> {
    const { tableName, className, schema, options, workflow, relations } = record

    // Skip if already registered (e.g., from a code-based module)
    if (ModelRegistry.get(tableName)) {
      logger.warn(`[Maker] Model "${tableName}" already registered, skipping`)
      return
    }

    // Create a dynamic class extending BaseModel
    const DynamicModel = class extends BaseModel {}

    // Set static properties
    Object.defineProperty(DynamicModel, 'name', { value: className })
    ;(DynamicModel as any).options = {
      tableName,
      timestamps: options?.timestamps !== false,
      softDelete: options?.softDelete || false,
      audit: options?.audit || false,
      multiTenant: options?.multiTenant || false,
      acl: options?.acl !== false,
      cache: options?.cache || false,
    }
    ;(DynamicModel as any).schema = schema || {}

    if (workflow) {
      ;(DynamicModel as any).workflow = workflow
    }

    if (relations) {
      ;(DynamicModel as any).relations = relations
    }

    // Register with ModelRegistry
    ModelRegistry.register(tableName, DynamicModel as any)

    logger.debug(`[Maker] Registered dynamic model: ${className} (${tableName})`)
  }

  /**
   * Register and activate a single model by its MakerModel ID.
   * Used when a user clicks "Activate" in the UI.
   */
  static async activateModel(id: string): Promise<void> {
    const record = await MakerModel.findById<any>(id)
    if (!record) {
      throw new Error(`MakerModel "${id}" not found`)
    }

    await this.registerDynamicModel(record)

    // Create the table
    const modelClass = ModelRegistry.get(record.tableName)
    if (modelClass) {
      await BaseModel.createAllTables()
    }

    // Update status
    await MakerModel.update(id, { status: 'active' })
  }

  /**
   * Deactivate a model — removes from registry (takes effect on restart).
   */
  static async deactivateModel(id: string): Promise<void> {
    await MakerModel.update(id, { status: 'inactive' })
    // Note: We don't remove from ModelRegistry at runtime to avoid breaking active requests.
    // The model will simply not be loaded on next restart.
  }
}
