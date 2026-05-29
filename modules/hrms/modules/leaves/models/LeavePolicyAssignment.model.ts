import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Leave policy assignment — pins one employee to one policy for a
 * leave period. On `actionApply`, the assignment posts the policy's
 * entitlements as opening-balance + accrual-schedule entries into the
 * leave ledger. Multiple non-overlapping assignments are allowed so an
 * employee's policy can change mid-year (e.g. on promotion).
 */
@Model({
  tableName: 'hr_leave_policy_assignments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeavePolicyAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    policyId: { type: 'uuid', required: true, reference: { table: 'hr_leave_policies', field: 'id', onDelete: 'CASCADE' } },

    leavePeriodCode: { type: 'string', length: 60 },
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },

    assignmentSource: {
      type: 'enum',
      enumName: 'hr_lpa_source_enum',
      enum: ['onboarding', 'annual_renewal', 'promotion', 'transfer', 'manual', 'bulk_import', 'auto_renewal'],
      default: 'manual',
    },

    proRated: { type: 'boolean', default: true },
    proRationStartDate: { type: 'date' },
    proRationDays: { type: 'integer' },
    carryForwardFromAssignmentId: { type: 'uuid', reference: { table: 'hr_leave_policy_assignments', field: 'id', onDelete: 'SET NULL' } },
    carryForwardDays: { type: 'decimal', precision: 8, scale: 2 },
    carryForwardEntitlements: { type: 'jsonb' },
    appliedEntitlements: { type: 'jsonb' },

    appliedAt: { type: 'datetime' },
    appliedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    revokedAt: { type: 'datetime' },
    revokeReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_lpa_state_enum',
      enum: ['draft', 'scheduled', 'applied', 'superseded', 'revoked', 'cancelled'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'effectiveFrom'] },
    { columns: ['policyId'] },
    { columns: ['state'] },
  ]

  static async actionApply(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'applied') continue
      await (this as any).update(id, { state: 'applied', appliedAt: new Date() })
      eventBus.emit('leave_policy_assignment:applied', { ...a, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} assignment(s) applied`, type: 'success' as const }
  }

  static async actionRevoke(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'revoked') continue
      await (this as any).update(id, { state: 'revoked', revokedAt: new Date() })
      eventBus.emit('leave_policy_assignment:revoked', { ...a, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} assignment(s) revoked`, type: 'warning' as const }
  }
}
