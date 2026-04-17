import { ModelRegistry, logger } from '@buildlish/core'
import { MakerField } from '../models/MakerField.model'

/**
 * MakerFieldLoader — On startup, reads all active MakerField records
 * and extends existing models with custom fields via ModelRegistry.extend().
 * DDLManager.ensureSchemaColumns() will pick up the new fields during createAllTables().
 */
export class MakerFieldLoader {
  /**
   * Load all active custom fields and extend their target models.
   * Called during MakerModule.initialize() AFTER all models are registered.
   */
  static async loadAll(): Promise<number> {
    try {
      const fields = await MakerField.findAll<any>({
        where: { status: 'active' },
        orderBy: [{ field: 'tableName', direction: 'asc' }],
      })

      if (!fields.data || fields.data.length === 0) {
        return 0
      }

      // Group by table name
      const byTable = new Map<string, any[]>()
      for (const field of fields.data) {
        const existing = byTable.get(field.tableName) || []
        existing.push(field)
        byTable.set(field.tableName, existing)
      }

      let applied = 0
      for (const [tableName, tableFields] of byTable) {
        try {
          const modelClass = ModelRegistry.get(tableName)
          if (!modelClass) {
            logger.warn(`[Maker] Model "${tableName}" not found for custom fields, skipping`)
            continue
          }

          // Build schema extension
          const schemaExtension: Record<string, any> = {}
          for (const field of tableFields) {
            schemaExtension[field.fieldName] = field.definition
          }

          // Extend the model's schema in-memory
          ModelRegistry.extend(tableName, { schema: schemaExtension })
          applied += tableFields.length

          logger.debug(`[Maker] Extended "${tableName}" with ${tableFields.length} custom field(s)`)
        } catch (err: any) {
          logger.error(`[Maker] Failed to extend "${tableName}": ${err.message}`)
        }
      }

      if (applied > 0) {
        logger.info(`[Maker] Applied ${applied} custom field(s) across ${byTable.size} model(s)`)
      }
      return applied
    } catch (err: any) {
      // Table might not exist on first run
      if (err.message?.includes('does not exist')) {
        return 0
      }
      logger.error(`[Maker] MakerFieldLoader.loadAll failed: ${err.message}`)
      return 0
    }
  }

  /**
   * Apply a single custom field at runtime (used when user creates a field in the UI).
   */
  static async applyField(fieldRecord: any): Promise<void> {
    const modelClass = ModelRegistry.get(fieldRecord.tableName)
    if (!modelClass) {
      throw new Error(`Model "${fieldRecord.tableName}" not found in registry`)
    }

    // Extend schema
    ModelRegistry.extend(fieldRecord.tableName, {
      schema: { [fieldRecord.fieldName]: fieldRecord.definition },
    })

    // Add the column to the actual table
    const { DDLManager } = await import('@buildlish/core')
    await (DDLManager as any).ensureSchemaColumns(
      fieldRecord.tableName,
      { [fieldRecord.fieldName]: fieldRecord.definition },
      modelClass,
    )

    logger.info(`[Maker] Applied custom field "${fieldRecord.fieldName}" to "${fieldRecord.tableName}"`)
  }
}
