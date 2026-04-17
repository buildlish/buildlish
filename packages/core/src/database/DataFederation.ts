import { DatabaseRouter } from './DatabaseRouter'
import { ServiceRegistry } from '../service/ServiceRegistry'
import { logger } from '../logger'

/**
 * DataFederation — resolves cross-database relations at the application level.
 *
 * When two models live on different databases (and FDW isn't set up), traditional
 * SQL JOINs won't work. DataFederation resolves these by:
 *
 *   1. Running the primary query on the model's own database
 *   2. Collecting foreign key IDs from the results
 *   3. Batch-fetching related records from the remote database (or via gateway API)
 *   4. Stitching the results together
 *
 * This is transparent to the caller — they get back fully populated records.
 *
 * Example:
 *   // fleet_vehicles.driverId → users.id (users on primary DB, fleet on fleet_db)
 *   const vehicles = await DataFederation.resolveRelations(
 *     'fleet_vehicles',
 *     vehicleRows,
 *     [{ field: 'driverId', targetTable: 'users', targetField: 'id', display: ['name', 'email'] }]
 *   )
 *   // Each vehicle now has driverId_data: { id, name, email }
 */

export interface RelationSpec {
  /** The foreign key field on the source record (e.g. 'driverId') */
  field: string
  /** The target table to look up (e.g. 'users') */
  targetTable: string
  /** The field on the target table to match (default: 'id') */
  targetField?: string
  /** Which fields to include from the target record (default: all) */
  display?: string[]
}

export class DataFederation {

  /**
   * Resolve many2one relations that span different databases.
   * Adds `<field>_data` to each record with the related record's data.
   */
  static async resolveRelations(
    sourceTable: string,
    records: Record<string, any>[],
    relations: RelationSpec[],
  ): Promise<Record<string, any>[]> {
    if (records.length === 0 || relations.length === 0) return records

    const sourcePool = DatabaseRouter.getPoolForTable(sourceTable)

    for (const rel of relations) {
      const targetPool = DatabaseRouter.getPoolForTable(rel.targetTable)
      const targetField = rel.targetField || 'id'

      // Collect unique FK IDs
      const ids = [...new Set(
        records
          .map(r => r[rel.field])
          .filter(v => v != null && v !== '')
      )]

      if (ids.length === 0) continue

      let relatedMap: Map<string, Record<string, any>>

      if (sourcePool === targetPool) {
        // Same database — direct query (fast path)
        relatedMap = await this.fetchDirect(rel.targetTable, targetField, ids, rel.display)
      } else if (DatabaseRouter.hasFDW(sourcePool, rel.targetTable)) {
        // FDW available — query via foreign table (still SQL, very fast)
        relatedMap = await this.fetchViaFDW(sourceTable, rel.targetTable, targetPool, targetField, ids, rel.display)
      } else if (!ServiceRegistry.isLocalModel(rel.targetTable)) {
        // Remote service — fetch via gateway API
        relatedMap = await this.fetchViaAPI(rel.targetTable, targetField, ids, rel.display)
      } else {
        // Different local pool — query the other pool directly
        relatedMap = await this.fetchFromPool(rel.targetTable, targetField, ids, rel.display)
      }

      // Stitch results
      for (const record of records) {
        const fkValue = record[rel.field]
        if (fkValue != null) {
          record[`${rel.field}_data`] = relatedMap.get(String(fkValue)) || null
        }
      }
    }

    return records
  }

  /**
   * Check if two tables are on the same database.
   * Useful for determining if a SQL JOIN is possible.
   */
  static canJoin(tableA: string, tableB: string): boolean {
    const poolA = DatabaseRouter.getPoolForTable(tableA)
    const poolB = DatabaseRouter.getPoolForTable(tableB)

    if (poolA === poolB) return true

    // Check if FDW makes it possible
    if (DatabaseRouter.hasFDW(poolA, tableB)) return true
    if (DatabaseRouter.hasFDW(poolB, tableA)) return true

    return false
  }

  // ── Private fetch strategies ──

  /** Fetch from the same database (standard query). */
  private static async fetchDirect(
    table: string,
    field: string,
    ids: any[],
    display?: string[],
  ): Promise<Map<string, Record<string, any>>> {
    const columns = display ? display.map(f => `"${f}"`).join(', ') : '*'
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ')
    const sql = `SELECT ${columns} FROM "${table}" WHERE "${field}" IN (${placeholders})`

    const rows = await DatabaseRouter.getMany(table, sql, ids)
    return this.toMap(rows, field)
  }

  /** Fetch via Foreign Data Wrapper (cross-DB but still SQL). */
  private static async fetchViaFDW(
    sourceTable: string,
    targetTable: string,
    remotePoolName: string,
    field: string,
    ids: any[],
    display?: string[],
  ): Promise<Map<string, Record<string, any>>> {
    const sourcePool = DatabaseRouter.getPoolForTable(sourceTable)
    const fdwTable = DatabaseRouter.getFDWTableName(sourcePool, remotePoolName, targetTable)
    const columns = display ? display.map(f => `"${f}"`).join(', ') : '*'
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ')

    // Query against the local pool using the FDW schema-qualified table name
    const sql = `SELECT ${columns} FROM ${fdwTable} WHERE "${field}" IN (${placeholders})`
    const rows = await DatabaseRouter.getMany(sourceTable, sql, ids)
    return this.toMap(rows, field)
  }

  /** Fetch via the gateway API (for remote service-owned models). */
  private static async fetchViaAPI(
    table: string,
    field: string,
    ids: any[],
    display?: string[],
  ): Promise<Map<string, Record<string, any>>> {
    const baseUrl = ServiceRegistry.getBaseUrlForModel(table)
    if (!baseUrl) return new Map()

    try {
      const internalSecret = process.env.INTERNAL_SECRET || ''
      const filter = JSON.stringify({ [field]: ids })
      const url = `${baseUrl}/api/v1/${table}?filter=${encodeURIComponent(filter)}&limit=${ids.length}`

      const headers: Record<string, string> = { 'accept': 'application/json' }
      if (internalSecret) headers['x-internal-secret'] = internalSecret

      const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) })
      if (!res.ok) return new Map()

      const body = await res.json()
      const rows = body.data || []

      if (display) {
        const filtered = rows.map((r: any) => {
          const out: any = {}
          for (const f of display) out[f] = r[f]
          out[field] = r[field]
          return out
        })
        return this.toMap(filtered, field)
      }

      return this.toMap(rows, field)
    } catch (err: any) {
      logger.warn(`DataFederation: API fetch failed for ${table}: ${err.message}`)
      return new Map()
    }
  }

  /** Fetch from a different local pool (dedicated DB, no FDW). */
  private static async fetchFromPool(
    table: string,
    field: string,
    ids: any[],
    display?: string[],
  ): Promise<Map<string, Record<string, any>>> {
    const columns = display ? display.map(f => `"${f}"`).join(', ') : '*'
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(', ')
    const sql = `SELECT ${columns} FROM "${table}" WHERE "${field}" IN (${placeholders})`

    const rows = await DatabaseRouter.getMany(table, sql, ids)
    return this.toMap(rows, field)
  }

  private static toMap(rows: Record<string, any>[], keyField: string): Map<string, Record<string, any>> {
    const map = new Map<string, Record<string, any>>()
    for (const row of rows) {
      map.set(String(row[keyField]), row)
    }
    return map
  }
}
