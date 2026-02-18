import { db } from './connection'
import { TenantContext } from './tenant'

export class SoftDelete {
  static async softDelete(
    tableName: string,
    where: Record<string, any>
  ): Promise<any> {
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    const whereConditions = Object.entries(where)
      .map((_, i) => `$${i + 3}`)
      .join(' AND ')

    const sql = `
      UPDATE ${tableName}
      SET deleted_at = CURRENT_TIMESTAMP, updated_by = $1
      WHERE tenant_id = $2 AND ${whereConditions}
      RETURNING *
    `

    const params = [userId, tenantId, ...Object.values(where)]
    const result = await db.getOne(sql, params)
    return result
  }

  static async restore(
    tableName: string,
    where: Record<string, any>
  ): Promise<any> {
    const tenantId = TenantContext.getTenantId()
    const userId = TenantContext.getUserId()

    const whereConditions = Object.entries(where)
      .map((_, i) => `$${i + 3}`)
      .join(' AND ')

    const sql = `
      UPDATE ${tableName}
      SET deleted_at = NULL, updated_by = $1, updated_at = CURRENT_TIMESTAMP
      WHERE tenant_id = $2 AND ${whereConditions}
      RETURNING *
    `

    const params = [userId, tenantId, ...Object.values(where)]
    const result = await db.getOne(sql, params)
    return result
  }

  static async findWithDeleted(
    tableName: string,
    where?: Record<string, any>
  ): Promise<any[]> {
    const tenantId = TenantContext.getTenantId()
    let sql = `SELECT * FROM ${tableName} WHERE tenant_id = $1`
    const params: any[] = [tenantId]

    if (where) {
      let paramCount = 1
      for (const [field, value] of Object.entries(where)) {
        paramCount++
        sql += ` AND ${field} = $${paramCount}`
        params.push(value)
      }
    }

    return await db.getMany(sql, params)
  }

  static async findOnlyDeleted(
    tableName: string,
    where?: Record<string, any>
  ): Promise<any[]> {
    const tenantId = TenantContext.getTenantId()
    let sql = `SELECT * FROM ${tableName} WHERE tenant_id = $1 AND deleted_at IS NOT NULL`
    const params: any[] = [tenantId]

    if (where) {
      let paramCount = 1
      for (const [field, value] of Object.entries(where)) {
        paramCount++
        sql += ` AND ${field} = $${paramCount}`
        params.push(value)
      }
    }

    return await db.getMany(sql, params)
  }

  static async permanentDelete(
    tableName: string,
    where: Record<string, any>
  ): Promise<number> {
    const tenantId = TenantContext.getTenantId()

    const whereConditions = Object.entries(where)
      .map((_, i) => `$${i + 2}`)
      .join(' AND ')

    const sql = `
      DELETE FROM ${tableName}
      WHERE tenant_id = $1 AND ${whereConditions}
    `

    const params = [tenantId, ...Object.values(where)]
    const affected = await db.execute(sql, params)
    return affected
  }
}