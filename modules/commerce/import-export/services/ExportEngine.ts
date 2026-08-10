import { ModelRegistry } from '@buildlish/core'
import { CSVParser } from './CSVParser'

/**
 * ExportEngine — stream rows out as CSV or JSON.
 *
 * For interactive admin use; cron-driven exports should go to
 * the file module + S3 backend rather than buffer in memory.
 */
export class ExportEngine {
  static async exportCsv(input: {
    model: string
    where?: Record<string, any>
    limit?: number
    columns?: string[]
  }): Promise<string> {
    const Model: any = ModelRegistry.get(input.model)
    if (!Model) throw new Error(`Model "${input.model}" not registered`)
    const rows: any[] = await Model.findAll({
      where: input.where ?? {}, limit: input.limit ?? 5000,
    }).catch(() => [])
    const columns = input.columns && input.columns.length > 0
      ? input.columns
      : Object.keys(Model.schema ?? {}).filter((k) => !['deletedAt', 'createdBy', 'updatedBy'].includes(k))
    return CSVParser.serialize(columns, rows)
  }

  static async exportJson(input: {
    model: string
    where?: Record<string, any>
    limit?: number
  }): Promise<any[]> {
    const Model: any = ModelRegistry.get(input.model)
    if (!Model) throw new Error(`Model "${input.model}" not registered`)
    return await Model.findAll({
      where: input.where ?? {}, limit: input.limit ?? 5000,
    }).catch(() => [])
  }
}
