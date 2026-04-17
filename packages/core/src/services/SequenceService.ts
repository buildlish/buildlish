import { tenantDb as db } from '../database/tenantDb'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'
import { config as appConfig } from '../config'

interface SequenceRow {
  id: string
  code: string
  prefix: string | null
  suffix: string | null
  separator: string | null
  currentvalue: number
  minvalue: number
  maxvalue: number
  increment: number
  paddinglength: number
  paddingchar: string | null
  resetperiod: 'never' | 'daily' | 'monthly' | 'yearly'
  lastresetat: Date | null
  format: string | null
  isactive: boolean
  islocked: boolean
  companyid: string | null
  branchid: string | null
}

export class SequenceService {
  /**
   * Get the next formatted value for a sequence code.
   * Uses SELECT ... FOR UPDATE for thread-safe atomicity.
   * Handles reset periods (daily, monthly, yearly).
   */
  static async getNext(
    code: string,
    context?: { companyId?: string; branchId?: string }
  ): Promise<string> {
    const strategy = appConfig.get('TENANT_STRATEGY')
    const tenantId = TenantContext.getTenantId()

    return db.transaction(async (client) => {
      // Lock the sequence row for this transaction
      let sql = `SELECT * FROM sequences WHERE code = $1`
      const params: any[] = [code]
      let paramCount = 1

      // Scope to tenant (only for row strategy)
      if (strategy === 'row') {
        paramCount++
        sql += ` AND tenant_id = $${paramCount}`
        params.push(tenantId)
      }

      // Optionally scope to company/branch
      if (context?.companyId) {
        paramCount++
        sql += ` AND (companyid = $${paramCount} OR companyid IS NULL)`
        params.push(context.companyId)
      }
      if (context?.branchId) {
        paramCount++
        sql += ` AND (branchid = $${paramCount} OR branchid IS NULL)`
        params.push(context.branchId)
      }

      sql += ` FOR UPDATE`

      const result = await client.query(sql, params)
      const seq: SequenceRow | undefined = result.rows[0]

      if (!seq) {
        throw new Error(`Sequence not found: ${code}`)
      }

      if (!seq.isactive) {
        throw new Error(`Sequence is inactive: ${code}`)
      }

      if (seq.islocked) {
        throw new Error(`Sequence is locked: ${code}`)
      }

      // Check if reset is needed
      let currentValue = Number(seq.currentvalue)
      if (this.needsReset(seq)) {
        currentValue = Number(seq.minvalue) || 0
        logger.info(`Sequence ${code} reset to ${currentValue} (period: ${seq.resetperiod})`)
      }

      // Increment
      const nextValue = currentValue + (Number(seq.increment) || 1)

      // Check max
      if (nextValue > Number(seq.maxvalue)) {
        throw new Error(`Sequence ${code} has reached its maximum value (${seq.maxvalue})`)
      }

      // Update the sequence row
      await client.query(
        `UPDATE sequences SET currentvalue = $1, lastresetat = $2, updated_at = NOW() WHERE id = $3`,
        [nextValue, new Date(), seq.id]
      )

      return this.formatValue(seq, nextValue)
    })
  }

  /**
   * Preview the next value without consuming it.
   */
  static async preview(code: string): Promise<string> {
    const strategy = appConfig.getTenantStrategy()
    const params: any[] = [code]
    let sql = 'SELECT * FROM sequences WHERE code = $1'

    if (strategy === 'row') {
      sql += ' AND tenant_id = $2'
      params.push(TenantContext.getTenantId())
    }

    const result = await db.getOne<SequenceRow>(sql, params)

    if (!result) {
      throw new Error(`Sequence not found: ${code}`)
    }

    let currentValue = Number(result.currentvalue)
    if (this.needsReset(result)) {
      currentValue = Number(result.minvalue) || 0
    }

    const nextValue = currentValue + (Number(result.increment) || 1)
    return this.formatValue(result, nextValue)
  }

  /**
   * Format the sequence value using prefix/suffix/padding and date tokens.
   *
   * If `format` is set, uses template with tokens:
   *   {PREFIX}, {SUFFIX}, {SEP}, {VALUE}, {YYYY}, {MM}, {DD}
   *
   * Otherwise builds: prefix + separator + paddedValue + separator + suffix
   */
  private static formatValue(seq: SequenceRow, nextValue: number): string {
    const prefix = seq.prefix || ''
    const suffix = seq.suffix || ''
    const sep = seq.separator || ''
    const padLen = Number(seq.paddinglength) || 0
    const padChar = seq.paddingchar || '0'

    const paddedValue = padLen > 0
      ? String(nextValue).padStart(padLen, padChar)
      : String(nextValue)

    // Replace date tokens
    const now = new Date()
    const yyyy = String(now.getFullYear())
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')

    if (seq.format) {
      return seq.format
        .replace(/\{PREFIX\}/gi, prefix)
        .replace(/\{SUFFIX\}/gi, suffix)
        .replace(/\{SEP\}/gi, sep)
        .replace(/\{VALUE\}/gi, paddedValue)
        .replace(/\{YYYY\}/g, yyyy)
        .replace(/\{MM\}/g, mm)
        .replace(/\{DD\}/g, dd)
    }

    // Default format: prefix + sep + value + sep + suffix
    const parts: string[] = []
    if (prefix) parts.push(prefix)
    parts.push(paddedValue)
    if (suffix) parts.push(suffix)

    return parts.join(sep)
  }

  /**
   * Check if the sequence needs to be reset based on resetPeriod.
   */
  private static needsReset(seq: SequenceRow): boolean {
    if (seq.resetperiod === 'never') return false
    if (!seq.lastresetat) return false

    const lastReset = new Date(seq.lastresetat)
    const now = new Date()

    switch (seq.resetperiod) {
      case 'daily':
        return lastReset.toDateString() !== now.toDateString()
      case 'monthly':
        return lastReset.getMonth() !== now.getMonth() ||
               lastReset.getFullYear() !== now.getFullYear()
      case 'yearly':
        return lastReset.getFullYear() !== now.getFullYear()
      default:
        return false
    }
  }
}
