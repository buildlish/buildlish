import { logger, ModelRegistry } from '@buildlish/core'
import { ComplianceCheck } from '../models/ComplianceCheck.model'

/**
 * ComplianceService — Runs compliance checks against the database.
 *
 * Each check has a JSON rule that defines what to verify:
 * - data_integrity: check for orphaned records, null required fields, etc.
 * - access_review: verify user access patterns
 * - retention: check records older than retention period
 * - policy_violation: custom query-based policy checks
 */
export class ComplianceService {

  /**
   * Run a single compliance check by ID.
   */
  static async runCheck(checkId: string): Promise<{
    status: 'passed' | 'failed' | 'warning'
    recordsChecked: number
    issuesFound: number
    details: any[]
  }> {
    const check = await ComplianceCheck.findById<any>(checkId)
    if (!check) throw new Error('Compliance check not found')

    // Mark as running
    await ComplianceCheck.update(checkId, { status: 'running' })

    try {
      const rule = typeof check.rule === 'string' ? JSON.parse(check.rule) : check.rule
      let result: { recordsChecked: number; issuesFound: number; details: any[] }

      switch (check.checkType) {
        case 'data_integrity':
          result = await this.runDataIntegrityCheck(rule)
          break
        case 'retention':
          result = await this.runRetentionCheck(rule)
          break
        case 'access_review':
          result = await this.runAccessReviewCheck(rule)
          break
        case 'policy_violation':
        case 'custom':
          result = await this.runCustomCheck(rule)
          break
        default:
          result = { recordsChecked: 0, issuesFound: 0, details: [{ error: `Unknown check type: ${check.checkType}` }] }
      }

      const status = result.issuesFound === 0
        ? 'passed'
        : (check.severity === 'critical' ? 'failed' : 'warning')

      await ComplianceCheck.update(checkId, {
        status,
        lastRunAt: new Date().toISOString(),
        lastResult: result.details,
        recordsChecked: result.recordsChecked,
        issuesFound: result.issuesFound,
      })

      return { status, ...result }
    } catch (error: any) {
      logger.error(`Compliance check ${checkId} failed:`, error)
      await ComplianceCheck.update(checkId, {
        status: 'failed',
        lastRunAt: new Date().toISOString(),
        lastResult: [{ error: error.message }],
        issuesFound: 1,
      })
      return { status: 'failed', recordsChecked: 0, issuesFound: 1, details: [{ error: error.message }] }
    }
  }

  /**
   * Run all active compliance checks.
   */
  static async runAllActive(): Promise<{ total: number; passed: number; failed: number; warning: number }> {
    const checks = await ComplianceCheck.findAll<any>({
      where: { isActive: true },
    })

    const results = { total: 0, passed: 0, failed: 0, warning: 0 }

    for (const check of checks.data || []) {
      results.total++
      try {
        const result = await this.runCheck(check.id)
        if (result.status === 'passed') results.passed++
        else if (result.status === 'failed') results.failed++
        else results.warning++
      } catch {
        results.failed++
      }
    }

    return results
  }

  /**
   * Data integrity check: verify that referenced records exist,
   * required fields have values, etc.
   *
   * Rule format:
   * { model: 'table_name', checks: ['orphan_fks', 'null_required', 'duplicate_unique'] }
   */
  private static async runDataIntegrityCheck(rule: any): Promise<{
    recordsChecked: number; issuesFound: number; details: any[]
  }> {
    const modelClass = ModelRegistry.get(rule.model)
    if (!modelClass) {
      return { recordsChecked: 0, issuesFound: 1, details: [{ error: `Model "${rule.model}" not found` }] }
    }

    const schema = (modelClass as any).schema || {}
    const details: any[] = []
    let recordsChecked = 0
    let issuesFound = 0

    const checks: string[] = rule.checks || ['null_required']

    // Check for null values in required fields
    if (checks.includes('null_required')) {
      for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
        if (!fieldDef.required || fieldDef.primary || fieldDef.default) continue

        try {
          const result = await modelClass.findAll({
            where: { [fieldName]: null } as any,
            limit: 1,
          }) as any

          const count = result.total || result.data?.length || 0
          recordsChecked += count
          if (count > 0) {
            issuesFound += count
            details.push({
              check: 'null_required',
              field: fieldName,
              model: rule.model,
              count,
              message: `${count} record(s) have null value for required field "${fieldName}"`,
            })
          }
        } catch {
          // Skip fields we can't query
        }
      }
    }

    // Check for orphaned foreign keys
    if (checks.includes('orphan_fks')) {
      for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
        if (!fieldDef.reference?.table) continue

        const refModel = ModelRegistry.get(fieldDef.reference.table)
        if (!refModel) continue

        try {
          // Find records with non-null FK values
          const records = await modelClass.findAll({
            limit: 100,
          }) as any

          for (const record of (records.data || [])) {
            recordsChecked++
            const fkValue = (record as any)[fieldName]
            if (!fkValue) continue

            try {
              const ref = await refModel.findById(fkValue)
              if (!ref) {
                issuesFound++
                details.push({
                  check: 'orphan_fks',
                  field: fieldName,
                  model: rule.model,
                  recordId: (record as any).id,
                  orphanedValue: fkValue,
                  message: `Record ${(record as any).id} references non-existent ${fieldDef.reference.table} "${fkValue}"`,
                })
              }
            } catch {
              // Skip on error
            }
          }
        } catch {
          // Skip fields we can't query
        }
      }
    }

    return { recordsChecked, issuesFound, details }
  }

  /**
   * Retention check: find records older than the specified retention period.
   *
   * Rule format:
   * { model: 'table_name', dateField: 'createdAt', retentionDays: 365 }
   */
  private static async runRetentionCheck(rule: any): Promise<{
    recordsChecked: number; issuesFound: number; details: any[]
  }> {
    const modelClass = ModelRegistry.get(rule.model)
    if (!modelClass) {
      return { recordsChecked: 0, issuesFound: 1, details: [{ error: `Model "${rule.model}" not found` }] }
    }

    const dateField = rule.dateField || 'createdAt'
    const retentionDays = rule.retentionDays || 365
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays)

    try {
      const result = await modelClass.findAll({
        where: { [dateField]: { $lt: cutoffDate.toISOString() } } as any,
        limit: 1,
      }) as any

      const count = result.total || result.data?.length || 0

      return {
        recordsChecked: count,
        issuesFound: count,
        details: count > 0 ? [{
          check: 'retention',
          model: rule.model,
          count,
          retentionDays,
          cutoffDate: cutoffDate.toISOString(),
          message: `${count} record(s) are older than ${retentionDays} days and may need to be archived or deleted`,
        }] : [],
      }
    } catch {
      return { recordsChecked: 0, issuesFound: 0, details: [] }
    }
  }

  /**
   * Access review check: verify user access patterns.
   *
   * Rule format:
   * { check: 'inactive_users', inactiveDays: 90 }
   * { check: 'admin_count', maxAdmins: 5 }
   */
  private static async runAccessReviewCheck(rule: any): Promise<{
    recordsChecked: number; issuesFound: number; details: any[]
  }> {
    const details: any[] = []
    let recordsChecked = 0
    let issuesFound = 0

    const UserModel = ModelRegistry.get('users')
    if (!UserModel) {
      return { recordsChecked: 0, issuesFound: 1, details: [{ error: 'User model not found' }] }
    }

    if (rule.check === 'inactive_users') {
      const inactiveDays = rule.inactiveDays || 90
      const cutoff = new Date()
      cutoff.setDate(cutoff.getDate() - inactiveDays)

      try {
        const result = await UserModel.findAll({ limit: 1000 }) as any
        for (const user of (result.data || [])) {
          recordsChecked++
          const u = user as any
          const lastLogin = u.lastLoginAt ? new Date(u.lastLoginAt) : null
          if (!lastLogin || lastLogin < cutoff) {
            issuesFound++
            details.push({
              check: 'inactive_users',
              userId: u.id,
              userName: u.name || u.email,
              lastLogin: lastLogin?.toISOString() || 'never',
              message: `User "${u.name || u.email}" has not logged in for ${inactiveDays}+ days`,
            })
          }
        }
      } catch {
        // Skip
      }
    }

    if (rule.check === 'admin_count') {
      const maxAdmins = rule.maxAdmins || 5
      try {
        const GroupModel = ModelRegistry.get('groups')
        if (GroupModel) {
          const adminGroup = await GroupModel.findOne({ code: 'admin' }) as any
          if (adminGroup) {
            const UserGroupModel = ModelRegistry.get('user_groups')
            if (UserGroupModel) {
              const result = await UserGroupModel.findAll({
                where: { groupId: adminGroup.id } as any,
              }) as any
              recordsChecked = result.data?.length || 0
              if (recordsChecked > maxAdmins) {
                issuesFound = recordsChecked - maxAdmins
                details.push({
                  check: 'admin_count',
                  currentAdmins: recordsChecked,
                  maxAdmins,
                  message: `${recordsChecked} admin users found (max recommended: ${maxAdmins})`,
                })
              }
            }
          }
        }
      } catch {
        // Skip
      }
    }

    return { recordsChecked, issuesFound, details }
  }

  /**
   * Custom check: run a query-based check.
   *
   * Rule format:
   * { model: 'table_name', domain: [['field', 'op', 'value']], expectEmpty: true, message: '...' }
   */
  private static async runCustomCheck(rule: any): Promise<{
    recordsChecked: number; issuesFound: number; details: any[]
  }> {
    const modelClass = ModelRegistry.get(rule.model)
    if (!modelClass) {
      return { recordsChecked: 0, issuesFound: 1, details: [{ error: `Model "${rule.model}" not found` }] }
    }

    try {
      // Build where clause from domain
      const where: Record<string, any> = {}
      for (const condition of (rule.domain || [])) {
        if (Array.isArray(condition) && condition.length === 3) {
          const [field, op, value] = condition
          if (op === '=') where[field] = value
          else if (op === '!=') where[field] = { $ne: value }
          else if (op === '>') where[field] = { $gt: value }
          else if (op === '<') where[field] = { $lt: value }
        }
      }

      const result = await modelClass.findAll({ where: where as any, limit: 1 }) as any
      const count = result.total || result.data?.length || 0

      const expectEmpty = rule.expectEmpty !== false
      const isIssue = expectEmpty ? count > 0 : count === 0

      return {
        recordsChecked: count,
        issuesFound: isIssue ? count : 0,
        details: isIssue ? [{
          check: 'custom',
          model: rule.model,
          count,
          message: rule.message || `Found ${count} record(s) matching the violation criteria`,
        }] : [],
      }
    } catch (error: any) {
      return { recordsChecked: 0, issuesFound: 1, details: [{ error: error.message }] }
    }
  }
}
