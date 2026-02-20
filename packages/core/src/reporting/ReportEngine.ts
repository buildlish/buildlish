import { ModelRegistry } from '../model/registry'
import { logger } from '../logger'
import type { ReportDefinition, ReportResult, AggregateFunction } from './types'

export class ReportEngine {
  /**
   * Execute a report definition with runtime filters and return structured results.
   */
  static async execute(
    definition: ReportDefinition,
    filters: Record<string, any> = {}
  ): Promise<ReportResult> {
    const modelClass = ModelRegistry.get(definition.model)
    if (!modelClass) {
      throw new Error(`Model '${definition.model}' not found in registry`)
    }

    const where = this.buildWhere(definition, filters)
    const select = definition.columns
      .filter(c => !c.hidden)
      .map(c => c.field)

    const queryOptions: Record<string, any> = {
      where,
      select,
      acl: false,
    }

    if (definition.groupBy && definition.groupBy.length > 0) {
      queryOptions.groupBy = definition.groupBy
      // When grouping, select group fields + aggregate expressions
      queryOptions.select = this.buildGroupSelect(definition)
    }

    if (definition.orderBy) {
      queryOptions.orderBy = definition.orderBy
    }

    const rows = await modelClass.findAll(queryOptions) as Record<string, any>[]

    const aggregateColumns = definition.columns.filter(c => c.aggregate)
    let totals: Record<string, any> = {}
    if (aggregateColumns.length > 0 && !definition.groupBy?.length) {
      totals = await this.computeTotals(modelClass, aggregateColumns, where)
    }

    return {
      columns: definition.columns.filter(c => !c.hidden),
      rows,
      totals,
      metadata: {
        total: rows.length,
        executedAt: new Date().toISOString(),
        filters,
      },
    }
  }

  /**
   * Merge static domain from definition with runtime user filters.
   */
  static buildWhere(
    definition: ReportDefinition,
    filters: Record<string, any>
  ): Record<string, any> {
    const where: Record<string, any> = {}

    // Static domain conditions
    if (definition.domain) {
      Object.assign(where, definition.domain)
    }

    // Runtime filter values — only include non-empty values
    if (definition.filters) {
      for (const filterDef of definition.filters) {
        const value = filters[filterDef.field]
        if (value !== undefined && value !== null && value !== '') {
          where[filterDef.field] = value
        }
      }
    }

    // Extra filters not in definition (passed directly)
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '' && !where[key]) {
        where[key] = value
      }
    }

    return where
  }

  /**
   * Build SELECT expressions for grouped queries with aggregate functions.
   */
  private static buildGroupSelect(definition: ReportDefinition): string[] {
    const selects: string[] = []

    // Group-by fields come first
    if (definition.groupBy) {
      selects.push(...definition.groupBy)
    }

    // Aggregate columns
    for (const col of definition.columns) {
      if (col.aggregate) {
        selects.push(`${col.aggregate.toUpperCase()}(${col.field}) as ${col.field}`)
      }
    }

    return selects
  }

  /**
   * Compute totals row by running aggregate queries.
   */
  private static async computeTotals(
    modelClass: any,
    aggregateColumns: { field: string; aggregate?: AggregateFunction }[],
    where: Record<string, any>
  ): Promise<Record<string, any>> {
    const totals: Record<string, any> = {}

    try {
      const selectExpressions = aggregateColumns.map(col => {
        const fn = (col.aggregate || 'sum').toUpperCase()
        return `${fn}(${col.field}) as ${col.field}`
      })

      const result = await modelClass.findAll({
        where,
        select: selectExpressions,
        acl: false,
        limit: 1,
      })

      if (result.length > 0) {
        for (const col of aggregateColumns) {
          const rawValue = result[0][col.field]
          totals[col.field] = rawValue !== null ? Number(rawValue) : 0
        }
      }
    } catch (error) {
      logger.warn('Failed to compute report totals:', error)
    }

    return totals
  }
}
