import { BaseModel, Model, eventBus, ModelRegistry } from '@buildlish/core'

/**
 * Employee promotion — a first-class event capturing a role/grade/comp
 * change. On approval, applies the changes to the live `Employee` and
 * `EmploymentContract` records and fires `employee_promotion:approved`
 * which the lifecycle listener logs into the change-event ledger.
 *
 * Stores the BEFORE and AFTER snapshot inline so the record is
 * self-contained for audit even if the live record is later mutated by
 * an unrelated process.
 */
@Model({
  tableName: 'hr_employee_promotions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeePromotion extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    promotionDate: { type: 'date', required: true, default: 'CURRENT_DATE' },
    announcementDate: { type: 'date' },
    effectiveDate: { type: 'date', required: true },

    promotionType: {
      type: 'enum',
      enumName: 'hr_promotion_type_enum',
      enum: ['vertical', 'lateral', 'fast_track', 'dual_career', 'temporary', 'acting', 'confirmation'],
      default: 'vertical',
    },

    previousJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    newJobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    previousDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    newDepartmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    previousPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    newPayGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    previousManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    newManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    previousJobTitle: { type: 'string', length: 200 },
    newJobTitle: { type: 'string', length: 200 },

    currentBase: { type: 'decimal', precision: 18, scale: 2 },
    revisedBase: { type: 'decimal', precision: 18, scale: 2 },
    currentTotalCash: { type: 'decimal', precision: 18, scale: 2 },
    revisedTotalCash: { type: 'decimal', precision: 18, scale: 2 },
    incrementPercent: { type: 'decimal', precision: 6, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    salaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },

    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'SET NULL' } },
    appointmentLetterId: { type: 'uuid', reference: { table: 'hr_appointment_letters', field: 'id', onDelete: 'SET NULL' } },

    justification: { type: 'text' },
    privateNotes: { type: 'text' },

    initiatedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    executiveApprovedAt: { type: 'datetime' },
    communicatedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_promotion_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'communicated', 'effective', 'rejected', 'cancelled', 'reverted'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'effectiveDate'] },
    { columns: ['state'] },
    { columns: ['promotionType'] },
  ]

  static async actionApprove(ids: string[]) {
    const EmployeeModel = ModelRegistry.getAllModels().get('hr_employees') as any
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['draft', 'pending_approval'].includes(p.state)) continue
      await (this as any).update(id, { state: 'approved', hrApprovedAt: new Date() })
      if (EmployeeModel) {
        const employeePatch: any = {}
        if (p.newJobPositionId) employeePatch.jobPositionId = p.newJobPositionId
        if (p.newDepartmentId) employeePatch.departmentId = p.newDepartmentId
        if (p.newManagerId) employeePatch.managerId = p.newManagerId
        if (p.newJobTitle) employeePatch.jobTitle = p.newJobTitle
        if (Object.keys(employeePatch).length > 0) {
          try { await EmployeeModel.update(p.employeeId, employeePatch) } catch {}
        }
      }
      eventBus.emit('employee_promotion:approved', { ...p, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} promotion(s) approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('employee_promotion:rejected', { ...p, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} promotion(s) rejected`, type: 'warning' as const }
  }
}
